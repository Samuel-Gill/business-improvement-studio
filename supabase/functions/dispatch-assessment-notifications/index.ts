// Authorized notification dispatcher: reads recipients and release state from Supabase,
// claims unique outbox events, and invokes a Google Apps Script gateway server-side.
import {createClient} from 'npm:@supabase/supabase-js@2';

const url=Deno.env.get('SUPABASE_URL')||'';
const anonKey=Deno.env.get('SUPABASE_ANON_KEY')||'';
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const gatewayUrl=(Deno.env.get('GOOGLE_APPS_SCRIPT_URL')||'').trim();
const gatewayToken=(Deno.env.get('GOOGLE_APPS_SCRIPT_SECRET')||'').trim();
const adminEmail=(Deno.env.get('ADMIN_REPORT_EMAIL')||'').trim();
const configuredOrigin=(Deno.env.get('APP_ORIGIN')||'').trim();
const origin=(()=>{try{return configuredOrigin?new URL(configuredOrigin).origin:'';}catch{return configuredOrigin.replace(/\/+$/,'');}})();
// Use an explicit deployment signature to distinguish a stale hosted function from
// the local source. This is public build metadata, never a secret or account data.
const dispatcherVersion='2026-10-17-findings-no-pdf-v2';
const cors={'Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify({...body,dispatcherVersion}),{status,headers:{...cors,'Content-Type':'application/json','X-TSG-Dispatcher-Version':dispatcherVersion}});
const isUuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
type NotificationKind='client_receipt'|'admin_submission'|'client_findings_ready';
const validKinds:NotificationKind[]=['client_receipt','admin_submission','client_findings_ready'];

Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  // Safe, credential-free probe. Run GET /functions/v1/dispatch-assessment-notifications
  // after CLI deployment: older versions return 405 or omit dispatcherVersion.
  if(req.method==='GET')return json({service:'TSG assessment notifications',findingsReadyRequiresStoredPdf:false});
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(origin&&req.headers.get('origin')&&req.headers.get('origin')!==origin)return json({error:'Origin not allowed'},403);
  if(!url||!anonKey||!serviceKey){
    console.error('TSG notifications: missing Supabase project/service configuration');
    return json({error:'The notification service is missing Supabase configuration. Check Edge Function secrets and deployment.'},503);
  }
  const jwt=/^Bearer (.+)$/i.exec(req.headers.get('authorization')||'')?.[1];
  if(!jwt)return json({error:'Sign in required'},401);
  const requester=createClient(url,anonKey,{global:{headers:{Authorization:`Bearer ${jwt}`}},auth:{persistSession:false}});
  const {data:{user},error:authError}=await requester.auth.getUser(jwt);
  if(authError||!user)return json({error:'Session expired'},401);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:actor,error:actorError}=await admin.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
  if(actorError||actor?.is_active!==true)return json({error:'Account not active'},403);
  let body:{assessmentId?:string;action?:string};
  try{body=await req.json();}catch{return json({error:'Invalid request'},400);}
  if(!isUuid(body?.assessmentId)||!['submission','release'].includes(body.action||''))return json({error:'Invalid notification request'},400);
  const id=body.assessmentId;
  const {data:record,error:recordError}=await admin.from('assessments').select('id,owner_id,stage,review_status,data')
    .eq('id',id).maybeSingle();
  if(recordError||!record||record.stage!=='submitted'||record.data?.isDemo)return json({error:'Submitted assessment not found'},404);
  const isAdmin=actor.role==='admin';
  if(!isAdmin&&record.owner_id!==user.id)return json({error:'Assessment access denied'},403);
  if(body.action==='release'&&(!isAdmin||record.review_status!=='ready'))return json({error:'Only an administrator can notify clients about released findings'},403);

  // Diagnose incomplete demo setup *after* verifying the signed-in account and
  // assessment permissions. Never return secret values or token material.
  const missing=[
    !gatewayUrl?'GOOGLE_APPS_SCRIPT_URL':null,
    gatewayToken.length<48?'GOOGLE_APPS_SCRIPT_SECRET (at least 48 characters)':null,
    !adminEmail?'ADMIN_REPORT_EMAIL':null
  ].filter((item):item is string=>Boolean(item));
  if(missing.length){
    console.error('TSG notifications: missing or invalid secret names:',missing.join(', '));
    return json({error:`Gmail notifications are not configured. Check Supabase Edge Function secrets: ${missing.join(', ')}.`},503);
  }
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[^/?#]+\/exec(?:\?.*)?$/.test(gatewayUrl)){
    console.error('TSG notifications: GOOGLE_APPS_SCRIPT_URL is not a Google Apps Script /exec deployment URL');
    return json({error:'GOOGLE_APPS_SCRIPT_URL must be the deployed Google Apps Script Web App URL ending in /exec (not /dev).'},503);
  }

  const kinds:NotificationKind[]=body.action==='release'?['client_findings_ready']:['client_receipt','admin_submission'];
  const {data:ownerProfile}=await admin.from('profiles').select('display_name,is_active').eq('id',record.owner_id).maybeSingle();
  const {data:ownerAuth,error:ownerError}=await admin.auth.admin.getUserById(record.owner_id);
  if(ownerError)return json({error:'Unable to resolve account email'},502);
  // Supabase Auth email for username accounts is a non-deliverable sign-in
  // identity. Use the real contact email provided in Organization Profile for
  // client notifications, while retaining the legacy email path unchanged.
  const authEmail=ownerAuth.user?.email||'';
  let ownerEmail=authEmail;
  if(authEmail.toLowerCase().endsWith('@client-login.tsg.invalid')){
    const {data:organization,error:organizationError}=await admin.from('organization_profiles')
      .select('data').eq('owner_id',record.owner_id).maybeSingle();
    if(organizationError)return json({error:'Unable to load client contact information'},502);
    ownerEmail=typeof organization?.data?.contactEmail==='string'
      ?organization.data.contactEmail.trim():'';
  }
  const org=String(record.data?.company?.organizationName||'Client organization').slice(0,120);
  const name=String(ownerProfile?.display_name||record.data?.company?.contactPerson||'there').split(/\s+/)[0].slice(0,80);
  const assessmentType=record.data?.type==='quick'?'Quick':'Detailed';
  const results:{kind:NotificationKind;status:'sent'|'already_sent'|'failed'|'processing';error?:string}[]=[];

  for(const kind of kinds){
    const {data:event,error:eventError}=await admin.from('assessment_notifications').select('status')
      .eq('assessment_id',id).eq('kind',kind).maybeSingle();
    if(eventError||!event){results.push({kind,status:'failed',error:'Notification event missing. Run the Gmail notification migration.'});continue;}
    if(event.status==='sent'){results.push({kind,status:'already_sent'});continue;}
    if(kind!=='admin_submission'&&!ownerProfile?.is_active){
      results.push({kind,status:'failed',error:'Client account is inactive'});
      continue;
    }
    // A released assessment is sufficient for a findings-ready notification.
    // Client findings and the on-demand PDF are built from the saved assessment;
    // private report storage is optional, and no file or report link is emailed.
    // Do not strand this event as pending when there is no row in `reports`.
    const recipient=kind==='admin_submission'?adminEmail:ownerEmail;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)){
      results.push({kind,status:'failed',error:kind==='admin_submission'?'Administrator recipient email missing':'Client contact email missing. Ask the client to complete Organization Profile.'});continue;
    }
    const {data:claimed,error:claimError}=await admin.rpc('claim_assessment_notification',{p_assessment_id:id,p_kind:kind});
    if(claimError){
      console.error('TSG notifications: claim failed', {kind,code:claimError.code||'unknown'});
      results.push({kind,status:'failed',error:'Unable to reserve the notification. Check the claim_assessment_notification database function.'});
      continue;
    }
    if(!claimed){results.push({kind,status:'processing'});continue;}
    try{
      const response=await fetch(gatewayUrl,{
        method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({token:gatewayToken,kind,assessmentId:id,recipient,firstName:name,organization:org,assessmentType}),
        signal:AbortSignal.timeout(20000),redirect:'follow'
      });
      const result=await response.json().catch(()=>({accepted:false,error:'Google Apps Script did not return JSON. Verify the Web App /exec deployment and Anyone access.'})) as {accepted?:boolean;error?:string};
      if(!response.ok)throw new Error(`Google Apps Script returned HTTP ${response.status}. Verify the Web App is deployed as Me, accessible to Anyone, and authorized for MailApp.`);
      if(result.accepted!==true)throw new Error(String(result.error||'Google Apps Script did not accept the email').slice(0,200));
      await admin.from('assessment_notifications').update({status:'sent',last_error:null,sent_at:new Date().toISOString(),updated_at:new Date().toISOString()})
        .eq('assessment_id',id).eq('kind',kind).eq('status','processing');
      results.push({kind,status:'sent'});
    }catch(error){
      const reason=error instanceof Error?error.message:'Email provider unavailable';
      // Store sanitized diagnostic text, never credentials, passwords, or email bodies.
      const safeReason=reason.replaceAll(gatewayToken,'[redacted]').slice(0,180);
      await admin.from('assessment_notifications').update({status:'failed',last_error:safeReason,updated_at:new Date().toISOString()})
        .eq('assessment_id',id).eq('kind',kind).eq('status','processing');
      results.push({kind,status:'failed',error:safeReason});
    }
  }

  if(body.action==='submission'){
    const allAccepted=results.every(r=>r.status==='sent'||r.status==='already_sent');
    const finalStatus=allAccepted?'sent':'failed';
    await admin.from('assessments').update({delivery_status:finalStatus,delivery_id:allAccepted?'gmail-notifications':null}).eq('id',id);
    await admin.from('report_deliveries').upsert({assessment_id:id,owner_id:record.owner_id,status:finalStatus,provider_id:allAccepted?'gmail-notifications':null,
      error:allAccepted?null:'A submission notification is pending or failed',updated_at:new Date().toISOString()},{onConflict:'assessment_id'});
  }
  const accepted=results.every(r=>r.status==='sent'||r.status==='already_sent');
  return json({accepted,results,error:accepted?undefined:'One or more notifications could not be sent. Retry from the administrator workspace.'});
});
