/** Standalone Edge Function security smoke test. Requires the project's TypeScript dev dependency. */
import {createRequire} from 'node:module';
const ts=createRequire(import.meta.url)('typescript');
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const fakeAdmin='00000000-0000-4000-8000-000000000001';
const fakeClient='00000000-0000-4000-8000-000000000002';
let signedIn=fakeAdmin;
const users=new Map([
 [fakeAdmin,{id:fakeAdmin,role:'admin',is_active:true,app_metadata:{role:'tsg_admin'}}],
 [fakeClient,{id:fakeClient,role:'client',is_active:true,app_metadata:{team:'HR'}}]
]);
const resets=[];
const query=(kind)=>({
  select(){return this;},eq(){return this;},
  maybeSingle:async function(){return {data:kind==='profiles'?users.get(this._id??signedIn):null,error:null};},
  insert(v){resets.push({...v,id:crypto.randomUUID()});return{select(){return this;},single:async()=>({data:{id:resets.at(-1).id},error:null})};},
  update(v){this._value=v;return{eq:async()=>{Object.assign(resets.at(-1),v);return {error:null};}};},
  _id:null
});
function profileQuery(){const q=query('profiles');q.eq=function(_field,id){this._id=id;return this;};return q;}
const client={auth:{getUser:async()=>({data:{user:users.get(signedIn)},error:null})}};
const admin={
 from(table){if(table==='profiles')return profileQuery();if(table==='client_password_reset_events')return query('audit');throw Error('Unknown table '+table);},
 auth:{admin:{
  getUserById:async(id)=>({data:{user:users.get(id)||null},error:null}),
  updateUserById:async(id,values)=>{const user=users.get(id);if(!user)return {error:Error('Not found')};Object.assign(user,values);return {error:null};}
 }}
};
const helperSource=await readFile(new URL('../supabase/functions/_shared/clientPasswordReset.ts',import.meta.url),'utf8');
const transpile=(source)=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const helperModule={exports:{}};
vm.runInNewContext(transpile(helperSource),{exports:helperModule.exports,module:helperModule,crypto,Uint8Array,TextEncoder,globalThis:{crypto},Error});
const edgeSource=await readFile(new URL('../supabase/functions/admin-manage-clients/index.ts',import.meta.url),'utf8');
let handler;
const edgeModule={exports:{}};
vm.runInNewContext(transpile(edgeSource),{
 exports:edgeModule.exports,module:edgeModule,
 require(id){if(id.startsWith('npm:'))return {createClient:(_url,key)=>key==='public-key'?client:admin};return helperModule.exports;},
 Deno:{env:{get:key=>({SUPABASE_URL:'https://example.invalid',SUPABASE_ANON_KEY:'public-key',SUPABASE_SERVICE_ROLE_KEY:'service-key'}[key])},serve:fn=>{handler=fn;}},
 Response,Request,Headers,crypto,Uint8Array,TextEncoder,Date,JSON,Error,console
});
async function invoke(body){const res=await handler(new Request('https://example.invalid/functions/v1/admin-manage-clients',{
 method:'POST',headers:{authorization:'Bearer TEST','Content-Type':'application/json'},body:JSON.stringify(body)
}));return {status:res.status,...await res.json()};}
function assert(ok,why){if(!ok)throw Error(why);console.log('PASS',why);}
const rejectedAdmin=await invoke({action:'reset-password',clientId:fakeAdmin});
assert(rejectedAdmin.status===404,'cannot reset an administrator using client API');
signedIn=fakeClient;
const unauthorized=await invoke({action:'reset-password',clientId:fakeClient});
assert(unauthorized.status===403,'client cannot reset another account');
signedIn=fakeAdmin;
const reset=await invoke({action:'reset-password',clientId:fakeClient});
assert(reset.status===200 && reset.temporaryPassword.length===24,'TSG admin receives a one-time generated password');
assert(users.get(fakeClient).app_metadata.tsg_password_reset_required===true,'client flagged for password replacement');
assert(Date.parse(users.get(fakeClient).app_metadata.tsg_password_reset_expires_at)>Date.now(),'reset replacement expires after 24 hours');
assert(typeof users.get(fakeClient).app_metadata.tsg_password_reset_proof==='string'&&!users.get(fakeClient).app_metadata.tsg_password_reset_proof.includes(reset.temporaryPassword),'only a password digest is stored in Auth metadata');
assert(resets.length===1 && resets[0].status==='succeeded'&&!('temporaryPassword' in resets[0]),'audit records successful event without secret');
signedIn=fakeClient;
const weak=await invoke({action:'complete-password-reset',newPassword:'weakpassword'});
assert(weak.status===400,'weak replacement rejected');
const wrong=await invoke({action:'complete-password-reset',temporaryPassword:'NotTheRealTemporaryPassword',newPassword:'MyVeryPrivatePassword12!'});
assert(wrong.status===403,'an old user session cannot bypass temporary-password possession');
const expiry=users.get(fakeClient).app_metadata.tsg_password_reset_expires_at;
users.get(fakeClient).app_metadata.tsg_password_reset_expires_at='2020-01-01T00:00:00.000Z';
const expired=await invoke({action:'complete-password-reset',temporaryPassword:reset.temporaryPassword,newPassword:'MyVeryPrivatePassword12!'});
assert(expired.status===403,'expired temporary password cannot complete reset');
users.get(fakeClient).app_metadata.tsg_password_reset_expires_at=expiry;
const updated=await invoke({action:'complete-password-reset',temporaryPassword:reset.temporaryPassword,newPassword:'MyVeryPrivatePassword12!'});
assert(updated.changed===true&&users.get(fakeClient).app_metadata.tsg_password_reset_required===false&&users.get(fakeClient).app_metadata.tsg_password_reset_proof===null&&users.get(fakeClient).app_metadata.tsg_password_reset_expires_at===null,'client changes own password and clears reset marker');
const second=await invoke({action:'complete-password-reset',newPassword:'MyVeryPrivatePassword13!'});
assert(second.status===409,'client cannot reuse password-reset endpoint after completion');
