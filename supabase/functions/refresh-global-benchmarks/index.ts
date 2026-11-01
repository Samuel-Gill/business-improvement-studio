// Deploy with --no-verify-jwt. Manual calls verify the TSG admin JWT; scheduled
// calls require the separate, long random GLOBAL_BENCHMARK_CRON_SECRET.
import {createClient} from 'npm:@supabase/supabase-js@2';
import {parseBls,parseWorldBank,type ExternalPoint} from '../_shared/global-benchmark-data.ts';
const origin=Deno.env.get('APP_ORIGIN')||'';
const headers={'Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json'}});
const url=Deno.env.get('SUPABASE_URL')||'';
const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const cronSecret=Deno.env.get('GLOBAL_BENCHMARK_CRON_SECRET')||'';
const metricSpecs=[
  {key:'logistics_lpi',series:'LP.LPI.OVRL.XQ',label:'Logistics Performance Index (country)',unit:'LPI index (1–5)',domain:'sales-distribution',mapping:'Contextual to shipping and distribution; country-level survey, NOT a TSG maturity score.',geographies:['USA']},
  {key:'internet_access',series:'IT.NET.USER.ZS',label:'Individuals using the Internet',unit:'% of population',domain:'technology',mapping:'Broad digital-access context; NOT a measure of enterprise IT infrastructure maturity.',geographies:['WLD','USA']},
  {key:'unemployment',series:'SL.UEM.TOTL.ZS',label:'Unemployment, modeled ILO estimate',unit:'% of labor force',domain:'hr',mapping:'Labor-market context for workforce planning; NOT an HR process performance measure.',geographies:['WLD','USA']},
  {key:'productivity',series:'SL.GDP.PCAP.EM.KD',label:'GDP per person employed',unit:'constant 2021 PPP international $',domain:'finance',mapping:'Economy-wide labor-productivity context; NOT finance process maturity or an industry average.',geographies:['WLD','USA']},
] as const;
const blsMetric={key:'us_nonfarm_productivity_change',series:'PRS85006092',label:'U.S. nonfarm business labor productivity growth',unit:'% change at annual rate, seasonally adjusted',domain:'finance',mapping:'U.S. nonfarm business aggregate context; not industry-specific or a company process score.'};
const abortFetch=async(url:string)=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{const response=await fetch(url,{headers:{'Accept':'application/json'},signal:controller.signal});if(!response.ok)throw new Error(`Official API returned HTTP ${response.status}`);return await response.json();}
  finally{clearTimeout(timeout);}
};
const asText=(error:unknown)=>error instanceof Error?error.message:String(error);
const geoLabels:Record<string,string>={USA:'United States',WLD:'World aggregate'};
Deno.serve(async request=>{
  if(request.method==='OPTIONS')return new Response(null,{headers});
  if(request.method!=='POST')return respond({error:'Method not allowed'},405);
  if(!url||!anon||!service)return respond({error:'Global benchmark service not configured'},503);
  const isCron=request.headers.get('x-global-benchmark-cron')==='true';
  // Authorization happens before any external request or database mutation.
  if(isCron){
    const supplied=request.headers.get('x-global-benchmark-secret')||'';
    if(!cronSecret||cronSecret.length<32||supplied.length!==cronSecret.length){return respond({error:'Scheduled refresh denied'},401);}
    let difference=0;for(let i=0;i<supplied.length;i++)difference|=supplied.charCodeAt(i)^cronSecret.charCodeAt(i);
    if(difference!==0)return respond({error:'Scheduled refresh denied'},401);
  }else{
    if(origin&&request.headers.get('origin')!==origin)return respond({error:'Origin not allowed'},403);
    const jwt=/^Bearer (.+)$/i.exec(request.headers.get('authorization')||'')?.[1];
    if(!jwt)return respond({error:'Authentication required'},401);
    const actor=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${jwt}`}}});
    const {data:{user},error:authError}=await actor.auth.getUser(jwt);
    if(authError||!user)return respond({error:'Invalid session'},401);
    const {data:profile,error:profileError}=await actor.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
    if(profileError||profile?.role!=='admin'||profile.is_active!==true)return respond({error:'TSG administrator access required'},403);
  }
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:settings,error:settingsError}=await db.from('global_benchmark_settings').select('*').eq('id',true).single();
  if(settingsError||!settings)return respond({error:'Apply the global process intelligence migration first'},503);
  if(!settings.enabled)return respond({skipped:true,reason:'Global benchmarking is disabled'});
  if(isCron){
    if(settings.frequency==='manual')return respond({skipped:true,reason:'Manual-only refresh'});
    const minimumMs=settings.frequency==='daily'?24*60*60*1000:7*24*60*60*1000;
    if(settings.last_attempt_at&&Date.now()-new Date(settings.last_attempt_at).getTime()<minimumMs)return respond({skipped:true,reason:'Not due'});
  }
  // Atomic due-claim: two simultaneous scheduled workers must not both ingest.
  // Manual requests share this 60-second lock to avoid duplicate requests.
  const claim=await db.rpc('claim_global_benchmark_refresh',{p_scheduled:isCron});
  if(claim.error)return respond({error:'Could not acquire refresh lease'},500);
  if(!claim.data)return respond({skipped:true,reason:'Refresh already claimed or not due'});
  const {data:run,error:runError}=await db.from('global_benchmark_refresh_runs').insert({requested_by:isCron?'scheduled':'manual'}).select('id').single();
  if(runError||!run)return respond({error:'Could not record refresh attempt'},500);
  const now=new Date().toISOString(),errors:string[]=[],counts:Record<string,number>={};
  async function ingest(provider:'world_bank'|'bls',spec:{key:string;label:string;unit:string;domain:string;mapping:string},geo:string,points:ExternalPoint[],sourceUrl:string){
    if(!points.length)throw new Error('Official source returned no numeric observations');
    const rows=points.filter(p=>Number.isFinite(p.value)).slice(0,100).map(p=>({
      provider,metric_key:spec.key,metric_label:spec.label,geographic_code:geo,geographic_label:geoLabels[geo]||geo,
      domain_id:spec.domain,mapping_note:spec.mapping,measurement_unit:spec.unit,observation_period:p.period,
      observation_value:p.value,source_url:sourceUrl,source_period_date:p.periodDate,last_verified_at:now
    }));
    if(!rows.length)throw new Error('No valid published observations');
    // Upsert changed values only if they changed; retain first_seen_at and
    // last_changed_at on unchanged observations through a database trigger.
    const {error}=await db.from('global_benchmark_observations').upsert(rows,{onConflict:'provider,metric_key,geographic_code,observation_period'});
    if(error)throw error;
    counts[provider]=(counts[provider]||0)+rows.length;
  }
  const currentYear=new Date().getUTCFullYear();
  if(settings.world_bank_enabled){
    for(const spec of metricSpecs){
      for(const geo of spec.geographies){
        const source=`https://api.worldbank.org/v2/country/${geo}/indicator/${spec.series}?format=json&per_page=50&date=${currentYear-8}:${currentYear}`;
        try{await ingest('world_bank',spec,geo,parseWorldBank(await abortFetch(source),spec.series,geo),`https://data.worldbank.org/indicator/${spec.series}`);}
        catch(e){errors.push(`World Bank ${spec.key}/${geo}: ${asText(e)}`.slice(0,250));}
      }
    }
  }
  if(settings.bls_enabled){
    const source=`https://api.bls.gov/publicAPI/v2/timeseries/data/${blsMetric.series}`;
    try{await ingest('bls',blsMetric,'USA',parseBls(await abortFetch(source),blsMetric.series),source);}
    catch(e){errors.push(`BLS ${blsMetric.series}: ${asText(e)}`.slice(0,250));}
  }
  if(settings.oecd_enabled)errors.push('OECD source is reserved for a verified dataset mapping; no OECD figures were fetched.');
  const count=Object.values(counts).reduce((a,b)=>a+b,0);
  const status=count>0?(errors.length?'partial':'success'):'failed';
  const {error:logError}=await db.from('global_benchmark_refresh_runs').update({completed_at:new Date().toISOString(),status,imported_count:count,details:{counts,errors}}).eq('id',run.id);
  const {error:stateError}=await db.from('global_benchmark_settings').update({last_success_at:count>0?new Date().toISOString():settings.last_success_at,last_error:errors.join(' | ').slice(0,1500)||null}).eq('id',true);
  if(logError||stateError)return respond({error:'Refresh finished but could not save its audit state'},500);
  return respond({status,observations_checked:count,errors});
});
