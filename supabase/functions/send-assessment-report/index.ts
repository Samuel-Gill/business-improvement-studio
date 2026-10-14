// Invoked only by a signed-in user. Secret values are stored in Supabase Edge Function Secrets.
import {createClient} from 'npm:@supabase/supabase-js@2';

const SB_URL=Deno.env.get('SUPABASE_URL')||'';
const PUBLIC_KEY=Deno.env.get('SUPABASE_ANON_KEY')||'';
const SERVICE_KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const EMAIL_KEY=Deno.env.get('RESEND_API_KEY')||'';
const EMAIL_FROM=Deno.env.get('RESEND_FROM_EMAIL')||'';
const ADMIN_EMAIL=Deno.env.get('ADMIN_REPORT_EMAIL')||'';
const ORIGIN=Deno.env.get('APP_ORIGIN')||'';
const cors={
  'Access-Control-Allow-Origin':ORIGIN||'null',
  'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Vary':'Origin',
  'Cache-Control':'no-store'
};
const json=(message:unknown,status=200)=>new Response(JSON.stringify(message),{status,headers:{...cors,'Content-Type':'application/json'}});
const safe=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));

Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(ORIGIN && req.headers.get('origin')!==ORIGIN)return json({error:'Origin not allowed'},403);
  if(!SB_URL||!PUBLIC_KEY||!SERVICE_KEY||!EMAIL_KEY||!EMAIL_FROM||!ADMIN_EMAIL)return json({error:'Report delivery is not configured'},503);
  const match=/^Bearer (.+)$/i.exec(req.headers.get('authorization')||'');
  if(!match)return json({error:'Authentication is required'},401);
  const userClient=createClient(SB_URL,PUBLIC_KEY,{global:{headers:{Authorization:`Bearer ${match[1]}`}},auth:{persistSession:false}});
  const {data:{user},error:userError}=await userClient.auth.getUser(match[1]);
  if(userError||!user)return json({error:'Session expired'},401);
  let body:{assessmentId?:string;pdfBase64?:string};
  try{body=await req.json();}catch{return json({error:'Invalid JSON'},400);}
  if(typeof body.assessmentId!=='string'||!/^[0-9a-f-]{36}$/i.test(body.assessmentId)||
     typeof body.pdfBase64!=='string'||body.pdfBase64.length<300||body.pdfBase64.length>3500000||
     !/^[A-Za-z0-9+/]+={0,2}$/.test(body.pdfBase64))return json({error:'Invalid report request'},400);
  let binary:string;
  try{binary=atob(body.pdfBase64);}catch{return json({error:'Invalid PDF encoding'},400);}
  if(!binary.startsWith('%PDF-')||binary.length>2500000)return json({error:'Invalid PDF attachment or PDF too large'},400);
  const {data:record,error:readError}=await userClient.from('assessments')
    .select('id,owner_id,stage,data').eq('id',body.assessmentId).single();
  if(readError||!record||record.stage!=='submitted'||record.data?.isDemo)return json({error:'Submitted assessment not found'},404);
  const admin=createClient(SB_URL,SERVICE_KEY,{auth:{persistSession:false}});
  // Limit repeat mail to one accepted delivery per assessment; retry failed attempts only.
  const claim=await admin.from('report_deliveries').insert({assessment_id:record.id,owner_id:record.owner_id,status:'pending'}).select().single();
  if(claim.error){
    const {data:existing}=await admin.from('report_deliveries').select('status,provider_id')
      .eq('assessment_id',record.id).single();
    if(existing?.status==='sent')return json({accepted:true,id:existing.provider_id,alreadySent:true});
    if(existing?.status!=='failed')return json({error:'A delivery is already in progress'},409);
    const {data:reclaimed,error:retryError}=await admin.from('report_deliveries')
      .update({status:'pending',error:null,updated_at:new Date().toISOString()})
      .eq('assessment_id',record.id).eq('status','failed').select().maybeSingle();
    if(retryError||!reclaimed)return json({error:'Unable to reserve delivery retry'},409);
  }
  await admin.from('assessments').update({delivery_status:'pending'}).eq('id',record.id);
  const fail=async(message:string,status=502)=>{
    await admin.from('report_deliveries').update({status:'failed',error:message,updated_at:new Date().toISOString()})
      .eq('assessment_id',record.id).eq('status','pending');
    await admin.from('assessments').update({delivery_status:'failed'}).eq('id',record.id);
    return json({error:message},status);
  };
  // A report is self-reported user data; do not treat the client-provided PDF as an audited score.
  const path=`${record.owner_id}/${record.id}/assessment.pdf`;
  const pdfBytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const {error:uploadError}=await admin.storage.from('assessment-reports')
    .upload(path,pdfBytes,{contentType:'application/pdf',upsert:true});
  if(uploadError)return fail('Could not store the report');
  const {error:reportError}=await admin.from('reports').upsert({
    assessment_id:record.id,owner_id:record.owner_id,storage_path:path
  },{onConflict:'assessment_id'});
  if(reportError)return fail('Could not index the report');
  const org=String(record.data?.company?.organizationName||'Client').slice(0,120);
  const clientEmail=String(record.data?.company?.contactEmail||'').slice(0,160);
  const b64data=btoa(Array.from(new TextEncoder().encode(JSON.stringify(record.data)),byte=>String.fromCharCode(byte)).join(''));
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:`Bearer ${EMAIL_KEY}`,'Content-Type':'application/json'},
    body:JSON.stringify({
      from:EMAIL_FROM,to:[ADMIN_EMAIL],
      subject:`New TSG assessment — ${org}`,
      html:`<div style="font-family:Arial,sans-serif;color:#17334e"><h2>New business assessment</h2><p><strong>${safe(org)}</strong> has completed an assessment.</p><p>Contact: ${safe(clientEmail)}</p><p>Assessment ID: ${safe(record.id)}</p><p>The PDF report and raw assessment snapshot are attached. Findings are self-reported and require consultant validation.</p></div>`,
      attachments:[
        {filename:`TSG-${record.id}.pdf`,content:body.pdfBase64},
        {filename:`TSG-${record.id}.json`,content:b64data,contentType:'application/json'}
      ]
    }),
    signal:AbortSignal.timeout(12000)
  }).catch(()=>null);
  if(!response?.ok)return fail('Report stored, but the email service rejected delivery. Please retry.');
  const sent=await response.json().catch(()=>({}));
  if(!sent.id)return fail('Email service did not confirm acceptance');
  await admin.from('report_deliveries').update({status:'sent',provider_id:sent.id,updated_at:new Date().toISOString()})
    .eq('assessment_id',record.id);
  // Database record status is advisory; the authoritative delivery state is in report_deliveries.
  await admin.from('assessments').update({delivery_status:'sent',delivery_id:sent.id}).eq('id',record.id);
  return json({accepted:true,id:sent.id});
});
