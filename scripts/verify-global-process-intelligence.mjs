import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
const db=new PGlite();
const setup=`CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN BYPASSRLS;CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated;CREATE SCHEMA storage;
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO authenticated;
GRANT SELECT ON storage.objects TO authenticated;GRANT USAGE ON SCHEMA public TO anon,authenticated;
SELECT set_config('request.jwt.claim.role','service_role',false);`;
const userAdmin='00000000-0000-4000-8000-000000000001';
const userClient='00000000-0000-4000-8000-000000000002';
await db.exec(setup);
const base=new URL('../supabase/migrations/',import.meta.url);
for(const name of (await readdir(base)).filter(n=>n.endsWith('.sql')).sort()){
  try{await db.exec(await readFile(new URL(name,base),'utf8'));}catch(e){console.error('FAIL migration:',name,e.message);throw e;}
}
async function assume(id,role){await db.exec('RESET ROLE');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",[id,role]);if(role==='authenticated')await db.exec('SET ROLE authenticated');}
async function expectRejected(label,fn){let threw=false;try{await fn();}catch{threw=true;}if(!threw)throw new Error('Denied action unexpectedly succeeded: '+label);console.log('PASS blocked',label);}
await db.exec(`insert into auth.users(id,email) values('${userAdmin}','admin@test.example'),('${userClient}','client@test.example');update public.profiles set role='admin' where id='${userAdmin}'`);
await assume(userClient,'authenticated');
const invisible=await db.query('select * from public.global_benchmark_settings');
if(invisible.rows.length)throw Error('Client can see external settings');
const clientAttempt=await db.query('update public.global_benchmark_settings set enabled=true where id=true returning id');
if(clientAttempt.rows.length)throw Error('Client changed global settings');console.log('PASS blocked client setting edit');
await expectRejected('client inserts fake external metric',()=>db.query("insert into public.global_benchmark_observations(provider,metric_key,metric_label,geographic_code,geographic_label,domain_id,mapping_note,measurement_unit,observation_period,observation_value,source_url) values('world_bank','fake','fake','USA','USA','hr','fake','%', '2026',77,'https://example.com')"));
await expectRejected('client invokes refresh claim',()=>db.query('select public.claim_global_benchmark_refresh(false)'));
await assume(userAdmin,'authenticated');
const visible=await db.query('select * from public.global_benchmark_settings');
if(visible.rows.length!==1||visible.rows[0].enabled!==false||visible.rows[0].frequency!=='weekly')throw Error('Feature must be OFF with weekly default');
await db.query('update public.global_benchmark_settings set enabled=true,frequency=\'daily\' where id=true');
await expectRejected('browser forges last success',()=>db.query("update public.global_benchmark_settings set last_success_at=now() where id=true"));
await expectRejected('browser uploads fabricated observations',()=>db.query("insert into public.global_benchmark_observations(provider,metric_key,metric_label,geographic_code,geographic_label,domain_id,mapping_note,measurement_unit,observation_period,observation_value,source_url) values('world_bank','fake','fake','USA','USA','hr','fake','%', '2026',77,'https://example.com')"));
await db.exec('RESET ROLE');await db.query("select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','service_role',false)");
const claim=(await db.query('select public.claim_global_benchmark_refresh(false) as acquired')).rows[0].acquired;
const second=(await db.query('select public.claim_global_benchmark_refresh(false) as acquired')).rows[0].acquired;
if(!claim||second)throw Error('Refresh claim concurrency protection failed');
const row={provider:'world_bank',metric_key:'internet_access',metric_label:'Internet users',geographic_code:'USA',geographic_label:'United States',domain_id:'technology',mapping_note:'Context only',measurement_unit:'%',observation_period:'2024',observation_value:90,source_url:'https://data.worldbank.org/indicator/IT.NET.USER.ZS'};
const keys=Object.keys(row),args=Object.values(row);
const values=keys.map((_,i)=>'$'+(i+1)).join(',');
await db.query(`insert into public.global_benchmark_observations(${keys.join(',')}) values(${values})`,args);
const old=(await db.query("select first_seen_at,last_changed_at from public.global_benchmark_observations where metric_key='internet_access'")).rows[0];
await db.query("update public.global_benchmark_observations set observation_value=90,last_verified_at=now() where metric_key='internet_access'");
const unchanged=(await db.query("select first_seen_at,last_changed_at from public.global_benchmark_observations where metric_key='internet_access'")).rows[0];
if(String(old.first_seen_at)!==String(unchanged.first_seen_at)||String(old.last_changed_at)!==String(unchanged.last_changed_at))throw Error('Same value mutated provenance');
await db.query("update public.global_benchmark_observations set observation_value=91 where metric_key='internet_access'");
await db.query('update public.global_benchmark_settings set enabled=false where id=true');
const disabled=(await db.query('select public.claim_global_benchmark_refresh(false) as acquired')).rows[0].acquired;
if(disabled)throw Error('Disabled refresh still claimed');
console.log('PASS migration, RLS, default OFF, update restrictions, lease, provenance, disable');
await db.close();
