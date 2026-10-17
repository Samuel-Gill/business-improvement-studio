// Administrator-only account provisioning and activation. Deploy with --no-verify-jwt;
// this function validates the caller's JWT and admin status on every request.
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
  if(!url||!publicKey||!serviceKey)return json({error:'Server account management is not configured'},503);
  const jwt=/^Bearer (.+)$/i.exec(req.headers.get('authorization')||'')?.[1];
  if(!jwt)return json({error:'Authentication required'},401);
  const caller=createClient(url,publicKey,{global:{headers:{Authorization:`Bearer ${jwt}`}},auth:{persistSession:false}});
  const {data:{user},error:userError}=await caller.auth.getUser(jwt);
  if(userError||!user)return json({error:'Invalid session'},401);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:actor,error:actorError}=await admin.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
  if(actorError||actor?.role!=='admin'||actor.is_active!==true)return json({error:'Administrator access required'},403);
  let body:Record<string,unknown>;
  try{body=await req.json();if(!body||typeof body!=='object'||Array.isArray(body))throw new Error();}catch{return json({error:'Invalid request'},400);}
  if(body.action==='create'){
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():'',
      name=typeof body.displayName==='string'?body.displayName.trim():'',
      password=typeof body.password==='string'?body.password:'';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return json({error:'Enter a valid client email address'},400);
    if(name.length<2||name.length>120)return json({error:'Client name must be 2–120 characters'},400);
    if(password.length<12||password.length>128)return json({error:'Use a password between 12 and 128 characters'},400);
    const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:name}});
    if(createError||!created.user)return json({error:createError?.message||'Account could not be created'},400);
    // The existing auth.users trigger normally creates the profile; synchronize
    // the display name without giving the new account elevated privileges.
    const {data:clientProfile,error:profileError}=await admin.from('profiles')
      .update({display_name:name}).eq('id',created.user.id).eq('role','client').select('id').maybeSingle();
    if(profileError||!clientProfile){
      await admin.auth.admin.deleteUser(created.user.id);
      return json({error:'Account profile setup failed; new account was rolled back'},500);
    }
    return json({id:created.user.id,email,displayName:name});
  }
  if(body.action==='set-active'){
    const id=typeof body.clientId==='string'?body.clientId:'',active=body.active;
    if(!uuid.test(id)||typeof active!=='boolean')return json({error:'Invalid client or status'},400);
    const {data:target,error:targetError}=await admin.from('profiles').select('id,role,is_active').eq('id',id).maybeSingle();
    if(targetError||!target||target.role!=='client')return json({error:'Client account not found'},404);
    // Do not short-circuit retries: an earlier Auth ban/unban can fail after the RLS flag changed.
    if(active){
      const {error:authError}=await admin.auth.admin.updateUserById(id,{ban_duration:'none'});
      if(authError)return json({error:'Could not reactivate client sign-in'},502);
      const {error:dbError}=await admin.from('profiles').update({is_active:true}).eq('id',id).eq('role','client');
      if(dbError){await admin.auth.admin.updateUserById(id,{ban_duration:'876000h'});return json({error:'Could not reactivate client access'},500);}
    }else{
      // Apply RLS lock FIRST so existing JWTs lose data access immediately.
      const {error:dbError}=await admin.from('profiles').update({is_active:false}).eq('id',id).eq('role','client');
      if(dbError)return json({error:'Could not deactivate client access'},500);
      const {error:authError}=await admin.auth.admin.updateUserById(id,{ban_duration:'876000h'});
      if(authError)return json({error:'Client data access is blocked, but sign-in ban failed. Retry deactivation or check Supabase Authentication.'},502);
    }
    return json({id,active});
  }
  return json({error:'Unknown action'},400);
});
