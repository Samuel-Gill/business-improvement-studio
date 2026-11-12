// Administrator-only account provisioning and activation. Deploy with --no-verify-jwt;
// this function validates the caller's JWT and admin status on every request.
import {createClient} from 'npm:@supabase/supabase-js@2';
import {projectCredentials} from '../_shared/projectKeys.ts';
import {generateTemporaryClientPassword,validClientReplacementPassword,temporaryPasswordDigest,equalDigest} from '../_shared/clientPasswordReset.ts';
const origin=Deno.env.get('APP_ORIGIN')||'';
const cors={'Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const companyAdminExistsMessage='This company already has a Company Administrator. Each company can have only one. Choose Team Contributor for this person, or select a different company.';
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(origin&&req.headers.get('origin')!==origin)return json({error:'Origin not allowed'},403);
  const {url,publicKey,serviceKey}=projectCredentials();
  if(!url||!publicKey||!serviceKey)return json({error:'Server account management is not configured'},503);
  const jwt=/^Bearer (.+)$/i.exec(req.headers.get('authorization')||'')?.[1];
  if(!jwt)return json({error:'Authentication required'},401);
  const caller=createClient(url,publicKey,{global:{headers:{Authorization:`Bearer ${jwt}`}},auth:{persistSession:false}});
  const {data:{user},error:userError}=await caller.auth.getUser(jwt);
  if(userError||!user)return json({error:'Invalid session'},401);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:actor,error:actorError}=await admin.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
  if(actorError||!actor||actor.is_active!==true)return json({error:'Active account required'},403);
  let body:Record<string,unknown>;
  try{body=await req.json();if(!body||typeof body!=='object'||Array.isArray(body))throw new Error();}catch{return json({error:'Invalid request'},400);}
  // A temporary password must be changed by the account owner. Only the
  // authenticated target can complete the reset; there is no clientId input.
  if(body.action==='complete-password-reset'){
    if(actor.role!=='client')return json({error:'Client account required'},403);
    const password=body.newPassword;
    const temporary=body.temporaryPassword;
    if(!validClientReplacementPassword(password))return json({error:'Use 12–128 characters with uppercase, lowercase, a number and a symbol'},400);
    const {data:{user:account},error:accountError}=await admin.auth.admin.getUserById(user.id);
    if(accountError||!account)return json({error:'Account not found'},404);
    if(account.app_metadata?.tsg_password_reset_required!==true)return json({error:'No administrator password reset is pending'},409);
    const expires=Date.parse(account.app_metadata?.tsg_password_reset_expires_at||'');
    if(!Number.isFinite(expires)||expires<=Date.now())return json({error:'The temporary password has expired. Ask your TSG administrator for a new reset.'},403);
    if(typeof temporary!=='string'||temporary.length!==24||!equalDigest(account.app_metadata?.tsg_password_reset_proof,await temporaryPasswordDigest(temporary)))
      return json({error:'The temporary password is incorrect. Ask your TSG administrator for a new reset if needed.'},403);
    if(temporary===password)return json({error:'Choose a different password than the temporary one'},400);
    const {error:passwordError}=await admin.auth.admin.updateUserById(user.id,{
      password,app_metadata:{...account.app_metadata,tsg_password_reset_required:false,tsg_password_reset_proof:null,tsg_password_reset_expires_at:null}
    });
    if(passwordError)return json({error:'Unable to change your password. Choose another strong password or contact TSG.'},502);
    return json({changed:true});
  }
  if(actor.role!=='admin')return json({error:'Administrator access required'},403);
  if(body.action==='reset-password'){
    const id=typeof body.clientId==='string'?body.clientId:'';
    if(!uuid.test(id))return json({error:'Select a valid client account'},400);
    const {data:target,error:targetError}=await admin.from('profiles').select('id,role,is_active').eq('id',id).maybeSingle();
    // Never change a TSG administrator password through the client reset flow.
    if(targetError||!target||target.role!=='client')return json({error:'Client account not found'},404);
    const {data:{user:account},error:accountError}=await admin.auth.admin.getUserById(id);
    if(accountError||!account)return json({error:'Authentication account not found'},404);
    // Create the audit entry BEFORE changing Supabase Auth. A missing migration
    // must fail closed, not issue an unrecorded password reset.
    const {data:audit,error:auditError}=await admin.from('client_password_reset_events')
      .insert({client_id:id,administrator_id:user.id,status:'started'})
      .select('id').single();
    if(auditError||!audit)return json({error:'Reset audit is unavailable. Apply the password reset migration first.'},503);
    const temporaryPassword=generateTemporaryClientPassword();
    const {error:resetError}=await admin.auth.admin.updateUserById(id,{
      password:temporaryPassword,
      app_metadata:{...account.app_metadata,tsg_password_reset_required:true,tsg_password_reset_proof:await temporaryPasswordDigest(temporaryPassword),tsg_password_reset_expires_at:new Date(Date.now()+24*60*60*1000).toISOString()}
    });
    await admin.from('client_password_reset_events')
      .update({status:resetError?'failed':'succeeded',completed_at:new Date().toISOString()})
      .eq('id',audit.id);
    if(resetError)return json({error:'Supabase Authentication could not reset this account. Try again.'},502);
    // One-time display to TSG admin only; never stored in profiles or audit events.
    return json({temporaryPassword});
  }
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
    const organizationId=typeof body.organizationId==='string'?body.organizationId:'';
    const organizationRole=typeof body.organizationRole==='string'?body.organizationRole:'';
    if(organizationId){
      if(!uuid.test(organizationId)||!['company_admin','contributor'].includes(organizationRole))
        return json({error:'Choose a valid company and account role.'},400);
      if(organizationRole==='company_admin'){
        // Guard before provisioning the Auth user. The unique index also
        // enforces this rule if two administrators submit concurrently.
        const {data:existingAdmin,error:checkError}=await admin.from('organization_memberships')
          .select('user_id').eq('organization_id',organizationId).eq('member_role','company_admin').maybeSingle();
        if(checkError)return json({error:'We could not check this company’s administrator. Please try again.'},503);
        if(existingAdmin)return json({error:companyAdminExistsMessage,code:'COMPANY_ADMIN_EXISTS'},409);
      }
    }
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
      if(membershipError){
        const {error:cleanupError}=await admin.auth.admin.deleteUser(created.user.id);
        if(cleanupError)return json({error:'We could not finish creating this account. Please contact support before trying again.'},500);
        if(organizationRole==='company_admin'&&membershipError.code==='23505')
          return json({error:companyAdminExistsMessage,code:'COMPANY_ADMIN_EXISTS'},409);
        if(membershipError.code==='23503')
          return json({error:'The selected company is no longer available. Please choose another company.'},404);
        return json({error:'We could not add this person to the selected company. Please refresh and try again. No account was created.'},409);
      }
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
