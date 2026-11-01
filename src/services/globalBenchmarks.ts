import {supabase} from './supabaseClient';

export type GlobalFrequency='daily'|'weekly'|'manual';
export type GlobalBenchmarkSettings={
  id:boolean;enabled:boolean;frequency:GlobalFrequency;
  world_bank_enabled:boolean;bls_enabled:boolean;oecd_enabled:boolean;
  last_attempt_at:string|null;last_success_at:string|null;last_error:string|null;
};
export type GlobalObservation={
  id:number;provider:'world_bank'|'bls'|'oecd';metric_key:string;metric_label:string;
  geographic_code:string;geographic_label:string;domain_id:string;mapping_note:string;
  measurement_unit:string;observation_period:string;observation_value:number;
  source_url:string;source_period_date:string|null;source_published_at:string|null;
  first_seen_at:string;last_verified_at:string;last_changed_at:string;
};
export type GlobalRun={id:number;started_at:string;completed_at:string|null;status:string;imported_count:number;details:{counts?:Record<string,number>;errors?:string[]}};
function client(){if(!supabase)throw new Error('Cloud configuration is required for global intelligence.');return supabase;}
export async function readGlobalSettings():Promise<GlobalBenchmarkSettings>{
  const {data,error}=await client().from('global_benchmark_settings').select('*').eq('id',true).single();
  if(error||!data)throw new Error(error?.message||'Global benchmark settings are unavailable. Apply the migration.');
  return data as GlobalBenchmarkSettings;
}
export async function updateGlobalSettings(changes:Partial<Pick<GlobalBenchmarkSettings,'enabled'|'frequency'|'world_bank_enabled'|'bls_enabled'>>):Promise<void>{
  const {data,error}=await client().from('global_benchmark_settings').update(changes).eq('id',true).select('id').maybeSingle();
  if(error||!data)throw new Error(error?.message||'Unable to save settings. TSG administrator role is required.');
}
export async function readGlobalObservations():Promise<GlobalObservation[]>{
  const rows:GlobalObservation[]=[];
  for(let start=0;;start+=500){
    const {data,error}=await client().from('global_benchmark_observations').select('*').order('id',{ascending:true}).range(start,start+499);
    if(error)throw error;
    rows.push(...((data||[]) as GlobalObservation[]));
    if(!data||data.length<500)break;
    if(rows.length>=10000)throw new Error('Global observations exceed the dashboard safety limit.');
  }
  return rows;
}
export async function readGlobalRefreshRuns():Promise<GlobalRun[]>{
  const {data,error}=await client().from('global_benchmark_refresh_runs')
    .select('id,started_at,completed_at,status,imported_count,details').order('started_at',{ascending:false}).limit(6);
  if(error)throw error;
  return (data||[]) as GlobalRun[];
}
export async function triggerGlobalRefresh():Promise<{status?:string;skipped?:boolean;reason?:string;observations_checked?:number;errors?:string[]}>{
  const {data,error}=await client().functions.invoke('refresh-global-benchmarks',{body:{action:'refresh'}});
  if(error)throw new Error(error.message||'The global refresh function could not be reached.');
  if(data?.error)throw new Error(String(data.error));
  return data;
}

/** Explicit, conservative thematic mappings; no numeric TSG/APQC maturity mapping. */
const processKeywords:Record<string,RegExp>={
  logistics_lpi:/logistic|deliver|shipment|shipping|freight|transport|distribution|dispatch|order.fulfill/i,
  internet_access:/internet|network|connectiv|infrastructure|digital|telecommunicat/i,
  unemployment:/workforce|recruit|employment|staff|talent|headcount|labor|human.resource/i,
  productivity:/productiv|performance|cost.management|financial.plan|budget|control/i,
  us_nonfarm_productivity_change:/productiv|performance|cost.management|financial.plan|budget|control/i
};
export function filterGlobalObservations(observations:GlobalObservation[],options:{domain:string;processCategory:string;geography:string}):GlobalObservation[]{
  return observations.filter(o=>
    (!options.domain||o.domain_id===options.domain)&&
    (!options.geography||o.geographic_code===options.geography)&&
    (!options.processCategory||(processKeywords[o.metric_key]?.test(options.processCategory)??false))
  );
}
export function globalMetricGroups(observations:GlobalObservation[]){
  const grouped=new Map<string,GlobalObservation[]>();
  for(const observation of observations){
    const key=`${observation.provider}:${observation.metric_key}:${observation.geographic_code}`;
    grouped.set(key,[...(grouped.get(key)||[]),observation]);
  }
  return [...grouped].map(([id,points])=>({id,points:points.sort((a,b)=>(a.source_period_date||a.observation_period).localeCompare(b.source_period_date||b.observation_period))}));
}
