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
    const firstName=typeof body.firstName==='string'?body.firstName.trim():'',
      lastName=typeof body.lastName==='string'?body.lastName.trim():'',
      username=typeof body.username==='string'?body.username.trim().toUpperCase():'',
      password=typeof body.password==='string'?body.password:'';
    if(!firstName||firstName.length>70||!lastName||lastName.length>70)return json({error:'Enter a first and last name (up to 70 characters each)'},400);
    if(!/^[A-Z][A-Z0-9_-]{2,31}$/.test(username))return json({error:'Username must be 3–32 characters, start with a letter, and contain only letters, numbers, hyphens or underscores'},400);
    if(password.length<12||password.length>128)return json({error:'Use a password between 12 and 128 characters'},400);
    const {data:duplicate,error:duplicateError}=await admin.from('profiles').select('id').ilike('username',username).maybeSingle();
    if(duplicateError)return json({error:'Could not verify username availability. Apply the client username SQL migration first.'},503);
    if(duplicate)return json({error:`Username ${username} already exists. Choose another.`},409);
    const name=`${firstName} ${lastName}`;
    // Supabase Auth requires an email login identifier. This non-deliverable internal
    // identity is NEVER a notification destination; the client supplies a real
    // contact email in Organization Profile during first-login onboarding.
    const email=`${username.toLowerCase()}@client-login.tsg.invalid`;
    const {data:created,error:createError}=await admin.auth.admin.createUser({
      email,password,email_confirm:true,
      user_metadata:{display_name:name,first_name:firstName,last_name:lastName,username}
    });
    if(createError||!created.user){
      const reason=createError?.message||'Account could not be created';
      const duplicateAuth=/already|registered|exists|duplicate|unique/i.test(reason);
      return json({error:duplicateAuth?`Username ${username} already exists. Choose another.`:reason},duplicateAuth?409:400);
    }
    // Preserve existing trigger/RLS, and store the admin-chosen identity separately.
    const organizationId=typeof body.organizationId==='string'?body.organizationId:'';
    const organizationRole=typeof body.organizationRole==='string'?body.organizationRole:'';
    if(organizationId){
      if(!uuid.test(organizationId)||!['company_admin','contributor'].includes(organizationRole)){
        await admin.auth.admin.deleteUser(created.user.id);return json({error:'Select a valid organization and account role'},400);
      }
    }
    const {data:clientProfile,error:profileError}=await admin.from('profiles')
      .update({username,first_name:firstName,last_name:lastName,display_name:name})
      .eq('id',created.user.id).eq('role','client').select('id').maybeSingle();
    if(profileError||!clientProfile){
      await admin.auth.admin.deleteUser(created.user.id);
      if(profileError?.code==='23505')return json({error:`Username ${username} already exists. Choose another.`},409);
      return json({error:'Account profile setup failed. Apply the username migration, then retry. New account creation was rolled back.'},500);
    }
    if(organizationId){
      const {error:membershipError}=await admin.from('organization_memberships')
        .insert({organization_id:organizationId,user_id:created.user.id,member_role:organizationRole});
      if(membershipError){await admin.auth.admin.deleteUser(created.user.id);return json({error:'Account could not be assigned to the organization. Ensure it exists and has no other company administrator. Account creation was rolled back.'},409);}
    }
    return json({id:created.user.id,username,displayName:name});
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
