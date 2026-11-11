import {PGlite} from '@electric-sql/pglite';
import {readdir,readFile} from 'node:fs/promises';
export const ADMIN='00000000-0000-4000-8000-000000000001';
export const CLIENT='00000000-0000-4000-8000-000000000002';
export const OTHER='00000000-0000-4000-8000-000000000003';
export const NEW_MIGRATION='20261022000000_consultations_and_maturity_insights.sql';
export async function migrationText(name=NEW_MIGRATION){return readFile(new URL(`../../../supabase/test-fixtures/legacy-migrations/${name}`,import.meta.url),'utf8');}
export async function createStudioDatabase(){
  const db=new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}',raw_app_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA storage TO authenticated;
    GRANT SELECT ON storage.objects TO authenticated;
    GRANT USAGE ON SCHEMA public TO anon,authenticated;
    SELECT set_config('request.jwt.claim.role','service_role',false);
  `);
  const files=(await readdir(new URL('../../../supabase/test-fixtures/legacy-migrations/',import.meta.url))).filter(name=>name.endsWith('.sql')&&name<NEW_MIGRATION).sort();
  for(const file of files)await db.exec(await migrationText(file));
  await db.exec(`INSERT INTO auth.users(id,email) VALUES('${ADMIN}','admin@example.test'),('${CLIENT}','one@example.test'),('${OTHER}','two@example.test');
    UPDATE public.profiles SET role='admin' WHERE id='${ADMIN}';
    UPDATE public.profiles SET username='TSG01',display_name='Client One' WHERE id='${CLIENT}';
    UPDATE public.profiles SET username='TSG02',display_name='Client Two' WHERE id='${OTHER}';
    INSERT INTO public.organization_profiles(owner_id,data) VALUES('${CLIENT}','{"organizationName":"Example Organization","numberOfLocations":1,"industry":"Services"}');
  `);
  return db;
}
export async function asUser(db:PGlite,id:string,role='authenticated'){
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",[id,role]);
  await db.exec(`SET ROLE ${role==='anon'?'anon':'authenticated'}`);
}
export async function asOwner(db:PGlite){
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','service_role',false)");
}
