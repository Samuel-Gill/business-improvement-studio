// Saves the assessment PDF privately in Supabase. Notification email delivery
// is handled separately by dispatch-assessment-notifications (Gmail/Apps Script).
// This function never sends private reports or answers by email.
import {createClient} from 'npm:@supabase/supabase-js@2';

const SB_URL=Deno.env.get('SUPABASE_URL')||'';
const PUBLIC_KEY=Deno.env.get('SUPABASE_ANON_KEY')||'';
const SERVICE_KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const ORIGIN=Deno.env.get('APP_ORIGIN')||'';
const cors={'Access-Control-Allow-Origin':ORIGIN||'null','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(ORIGIN&&req.headers.get('origin')!==ORIGIN)return json({error:'Origin not allowed'},403);
  if(!SB_URL||!PUBLIC_KEY||!SERVICE_KEY)return json({error:'Report storage is not configured'},503);
  const jwt=/^Bearer (.+)$/i.exec(req.headers.get('authorization')||'')?.[1];
  if(!jwt)return json({error:'Sign in required'},401);
  const requester=createClient(SB_URL,PUBLIC_KEY,{global:{headers:{Authorization:`Bearer ${jwt}`}},auth:{persistSession:false}});
  const {data:{user},error:userError}=await requester.auth.getUser(jwt);
  if(userError||!user)return json({error:'Session expired'},401);
  const admin=createClient(SB_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile}=await admin.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
  if(!profile||profile.is_active!==true)return json({error:'Account is inactive'},403);
  let body:{assessmentId?:string;pdfBase64?:string;publishRevision?:number};
  try{body=await req.json();}catch{return json({error:'Invalid request'},400);}
  if(typeof body?.assessmentId!=='string'||!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(body.assessmentId)||
      typeof body.pdfBase64!=='string'||body.pdfBase64.length<300||body.pdfBase64.length>3500000||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(body.pdfBase64))return json({error:'Invalid PDF request'},400);
  let binary:string;
  try{binary=atob(body.pdfBase64);}catch{return json({error:'Invalid PDF encoding'},400);}
  if(!binary.startsWith('%PDF-')||binary.length>2500000)return json({error:'Invalid PDF file or PDF too large'},400);
  const {data:record,error:readError}=await admin.from('assessments').select('id,owner_id,stage,review_status,data')
    .eq('id',body.assessmentId).maybeSingle();
  if(readError||!record||record.stage!=='submitted'||record.data?.isDemo)return json({error:'Submitted assessment not found'},404);
  if(record.owner_id!==user.id&&profile.role!=='admin')return json({error:'Assessment access denied'},403);
  if(record.review_status==='ready')return json({error:'Withdraw release before replacing an official report'},409);
  const publishing=body.publishRevision!==undefined;
  if(publishing){
    if(profile.role!=='admin'||!Number.isSafeInteger(body.publishRevision)||body.publishRevision! < 0)
      return json({error:'TSG administrator and valid blueprint revision required'},403);
    const {data:revisionRow,error:revisionError}=await admin.from('assessment_blueprint_edits')
      .select('revision').eq('assessment_id',record.id).maybeSingle();
    if(revisionError||Number(revisionRow?.revision||0)!==body.publishRevision)
      return json({error:'Blueprint changed; refresh before generating the reviewed PDF'},409);
  }
  // Never overwrite a previously published PDF in place. Each consultant
  // review gets an immutable storage object; the reports row points to the
  // version approved for release. Old private objects remain audit artifacts.
  const path=publishing
    ?`${record.owner_id}/${record.id}/reviewed-v${body.publishRevision}-${crypto.randomUUID()}.pdf`
    :`${record.owner_id}/${record.id}/assessment.pdf`;
  const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
  const {error:uploadError}=await admin.storage.from('assessment-reports').upload(path,bytes,{contentType:'application/pdf',upsert:true});
  if(uploadError)return json({error:'Unable to save report PDF privately'},502);
  // Check again after Storage upload: a concurrent consultant edit must not
  // be marked as published using an old PDF.
  if(publishing){
    const {data:latest,error:latestError}=await admin.from('assessment_blueprint_edits')
      .select('revision').eq('assessment_id',record.id).maybeSingle();
    if(latestError||Number(latest?.revision||0)!==body.publishRevision)
      return json({error:'Blueprint changed during publication; regenerate the report'},409);
  }
  const {error:reportError}=await admin.from('reports').upsert({assessment_id:record.id,owner_id:record.owner_id,
    storage_path:path,blueprint_revision:publishing?body.publishRevision:-1,
    consultant_reviewed_pdf:publishing},{onConflict:'assessment_id'});
  if(reportError)return json({error:'Unable to index the saved report'},502);
  return json({accepted:true,id:record.id,stored:true,consultantReviewed:publishing});
});
