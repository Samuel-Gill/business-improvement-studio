// All stored-PDF requests are authenticated and authorization-checked each time.
// No long-lived signed URL is returned to the caller.
import {createClient} from 'npm:@supabase/supabase-js@2';
const origin=Deno.env.get('APP_ORIGIN')||'';
const cors={'Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(origin&&req.headers.get('origin')!==origin)return json({error:'Origin not allowed'},403);
  const url=Deno.env.get('SUPABASE_URL')||'',publicKey=Deno.env.get('SUPABASE_ANON_KEY')||'',serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!url||!publicKey||!serviceKey)return json({error:'Report access service not configured'},503);
  const jwt=/^Bearer (.+)$/i.exec(req.headers.get('authorization')||'')?.[1];
  if(!jwt)return json({error:'Sign in required'},401);
  const userClient=createClient(url,publicKey,{global:{headers:{Authorization:`Bearer ${jwt}`}},auth:{persistSession:false}});
  const {data:{user},error:authError}=await userClient.auth.getUser(jwt);
  if(authError||!user)return json({error:'Session expired'},401);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile}=await admin.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
  if(!profile||!profile.is_active)return json({error:'Account is inactive'},403);
  let body:{assessmentId?:string};
  try{body=await req.json();}catch{return json({error:'Invalid request'},400);}
  if(typeof body.assessmentId!=='string'||!uuid.test(body.assessmentId))return json({error:'Invalid assessment ID'},400);
  const {data:report,error:reportError}=await admin.from('reports').select('storage_path,owner_id,assessment_id')
    .eq('assessment_id',body.assessmentId).maybeSingle();
  if(reportError||!report)return json({error:'Stored report not found'},404);
  if(profile.role!=='admin'){
    if(report.owner_id!==user.id)return json({error:'Report not available'},403);
    const {data:assessment,error:readError}=await admin.from('assessments')
      .select('stage,review_status,owner_id').eq('id',body.assessmentId).maybeSingle();
    if(readError||!assessment||assessment.owner_id!==user.id||assessment.stage!=='submitted'||assessment.review_status!=='ready')
      return json({error:'Report has not been released for review'},403);
  }
  const {data:file,error:fileError}=await admin.storage.from('assessment-reports').download(report.storage_path);
  if(fileError||!file)return json({error:'Stored PDF could not be retrieved'},404);
  return new Response(file,{status:200,headers:{...cors,'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="TSG-assessment-${body.assessmentId}.pdf"`,'X-Content-Type-Options':'nosniff'}});
});
