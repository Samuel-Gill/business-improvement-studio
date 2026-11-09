/** Run with: node scripts/verify-admin-password-reset.mjs
 * Replays database migrations in PGlite and proves server-side reset restrictions.
 */
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
const db=new PGlite();
const admin='00000000-0000-4000-8000-000000000801';
const client='00000000-0000-4000-8000-000000000802';
const folder=new URL('../supabase/migrations/',import.meta.url);
await db.exec(`CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}',raw_app_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated;
CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO authenticated;GRANT SELECT ON storage.objects TO authenticated;
GRANT USAGE ON SCHEMA public TO anon,authenticated;SELECT set_config('request.jwt.claim.role','service_role',false);`);
for(const filename of (await readdir(folder)).filter(f=>f.endsWith('.sql')).sort()){
 try{await db.exec(await readFile(new URL(filename,folder),'utf8'));}
 catch(e){console.error('MIGRATION FAILED',filename,e.message);throw e;}
}
await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2),($3,$4)',[admin,'reset-admin@example.test',client,'reset-client@example.test']);
await db.query("UPDATE public.profiles SET role='admin' WHERE id=$1",[admin]);
async function as(user){await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[user]);await db.exec('SET ROLE authenticated');}
async function service(){await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','service_role',false)");}
async function check(label,condition){if(!condition)throw new Error(label);console.log('PASS',label);}
await as(client);
await check('normal client is active',(await db.query('SELECT private.account_active() AS allowed')).rows[0].allowed);
try{await db.query('INSERT INTO public.client_password_reset_events(client_id,administrator_id,status) VALUES($1,$2,\'started\')',[client,admin]);throw Error('unauthorized write unexpectedly succeeded');}
catch(e){if(e.message.includes('unexpectedly succeeded'))throw e;console.log('PASS client cannot write audit event');}
await service();
const event=(await db.query("INSERT INTO public.client_password_reset_events(client_id,administrator_id,status) VALUES($1,$2,'started') RETURNING id",[client,admin])).rows[0];
await db.query("UPDATE auth.users SET raw_app_meta_data='{\"tsg_password_reset_required\":true}'::jsonb WHERE id=$1",[client]);
await as(client);
await check('reset-required client is blocked by RLS helper',!(await db.query('SELECT private.account_active() AS allowed')).rows[0].allowed);
await check('reset-required client cannot read assigned domains',(await db.query('SELECT id FROM public.assessment_domains')).rows.length===0);
await service();
await db.query("UPDATE auth.users SET raw_app_meta_data='{\"tsg_password_reset_required\":false}'::jsonb WHERE id=$1",[client]);
await db.query("UPDATE public.client_password_reset_events SET status='succeeded',completed_at=now() WHERE id=$1",[event.id]);
await as(client);
await check('client restored after changing password',(await db.query('SELECT private.account_active() AS allowed')).rows[0].allowed);
await service();
const rows=(await db.query('SELECT client_id,administrator_id,status,completed_at FROM public.client_password_reset_events')).rows;
await check('reset audit contains identities and completion status only',rows.length===1&&rows[0].client_id===client&&rows[0].administrator_id===admin&&rows[0].status==='succeeded'&&!!rows[0].completed_at);
await db.close();
