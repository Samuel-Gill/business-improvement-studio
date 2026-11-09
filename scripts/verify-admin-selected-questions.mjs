/** Real PostgreSQL-compatible regression checks, without touching Supabase production. */
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const db=new PGlite();
const admin='00000000-0000-4000-8000-000000000011';
const client='00000000-0000-4000-8000-000000000012';
const lead='00000000-0000-4000-8000-000000000013';
const contributor='00000000-0000-4000-8000-000000000014';
const outsider='00000000-0000-4000-8000-000000000015';
const folder=new URL('../supabase/migrations/',import.meta.url);
await db.exec(`CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}',raw_app_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated; CREATE SCHEMA storage;
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO authenticated;
GRANT SELECT ON storage.objects TO authenticated;GRANT USAGE ON SCHEMA public TO anon,authenticated;
SELECT set_config('request.jwt.claim.role','service_role',false);`);
for(const file of (await readdir(folder)).filter(f=>f.endsWith('.sql')).sort()){
  try{await db.exec(await readFile(new URL(file,folder),'utf8'));}
  catch(e){console.error('MIGRATION FAILED',file,e.message);throw e;}
}
await db.exec(`INSERT INTO auth.users(id,email) VALUES
('${admin}','admin@example.test'),('${client}','client@example.test'),
('${lead}','lead@example.test'),('${contributor}','team@example.test'),('${outsider}','outsider@example.test');
UPDATE public.profiles SET role='admin' WHERE id='${admin}';`);
async function asUser(id){await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id]);await db.exec('SET ROLE authenticated');}
async function privileged(){await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','service_role',false)");}
async function denied(label,operation){
  try{await operation();throw new Error('UNEXPECTED SUCCESS: '+label);}
  catch(e){if(e.message.startsWith('UNEXPECTED SUCCESS:'))throw e;console.log('PASS rejected',label,':',e.message.slice(0,110));}
}
const rows=(await db.query("SELECT id,content FROM public.question_bank WHERE active AND content->>'domain'='legal' AND content->>'detailedAssessment'='true' ORDER BY position,id LIMIT 8")).rows;
assert.equal(rows.length,8);
const selected=[rows[0],rows[2],rows[4]];
await asUser(admin);
await db.query('INSERT INTO public.client_assessment_scopes(owner_id,domain_ids,question_limits,question_ids) VALUES($1,$2,$3,$4)',[client,['legal'],JSON.stringify({legal:3}),JSON.stringify({legal:selected.map(r=>r.id)})]);
const saved=(await db.query('SELECT question_ids FROM public.client_assessment_scopes WHERE owner_id=$1',[client])).rows[0].question_ids;
assert.deepEqual(saved.legal,selected.map(r=>r.id));
await denied('duplicate manual question',()=>db.query('UPDATE public.client_assessment_scopes SET question_ids=$2 WHERE owner_id=$1',[client,JSON.stringify({legal:[rows[0].id,rows[0].id,rows[4].id]})]));
await denied('wrong manual count',()=>db.query('UPDATE public.client_assessment_scopes SET question_ids=$2 WHERE owner_id=$1',[client,JSON.stringify({legal:[rows[0].id]})]));
await denied('other domain question',()=>db.query('UPDATE public.client_assessment_scopes SET question_ids=$2 WHERE owner_id=$1',[client,JSON.stringify({legal:[rows[0].id,rows[2].id,'TEC-01']})]));
await denied('unassigned manual domain',()=>db.query('UPDATE public.client_assessment_scopes SET question_ids=$2 WHERE owner_id=$1',[client,JSON.stringify({hr:[rows[0].id]})]));
await asUser(client);
const assessmentId=crypto.randomUUID();
const data={id:assessmentId,stage:'draft',type:'detailed',selectedDomains:['legal'],questionSnapshot:selected.map(r=>r.content)};
await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',[assessmentId,client,'draft',JSON.stringify(data)]);
console.log('PASS standalone assessment accepts exactly the configured manual IDs');
const tampered={...data,id:crypto.randomUUID(),questionSnapshot:[rows[0].content,rows[1].content,rows[4].content]};
await denied('client swaps a manually assigned question',()=>db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',[tampered.id,client,'draft',JSON.stringify(tampered)]));
const forbiddenScopeUpdate=await db.query('UPDATE public.client_assessment_scopes SET question_ids=$2 WHERE owner_id=$1 RETURNING owner_id',[client,JSON.stringify({})]);
assert.equal(forbiddenScopeUpdate.rows.length,0,'Client must not update consultant settings');
console.log('PASS client cannot update consultant question configuration');
await asUser(admin);await db.query('UPDATE public.question_bank SET active=false WHERE id=$1',[rows[2].id]);
await asUser(client);
const stale={...data,id:crypto.randomUUID()};
await denied('manual selection with a newly archived question',()=>db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',[stale.id,client,'draft',JSON.stringify(stale)]));
await asUser(admin);await db.query('UPDATE public.question_bank SET active=true WHERE id=$1',[rows[2].id]);
await asUser(admin);
await db.query('UPDATE public.client_assessment_scopes SET question_ids=$2,question_limits=$3 WHERE owner_id=$1',[client,JSON.stringify({}),JSON.stringify({legal:2})]);
await asUser(client);
await db.query('UPDATE public.assessments SET data=$2 WHERE id=$1',[assessmentId,JSON.stringify({...data,updatedAt:new Date().toISOString()})]);
console.log('PASS frozen standalone draft survives configuration changes');
await asUser(admin);
const org=(await db.query("SELECT public.create_client_organization('Selected Questions Ltd','Manufacturing') id")).rows[0].id;
await db.query('SELECT public.add_organization_member($1,$2,$3)',[org,lead,'company_admin']);
await db.query('SELECT public.add_organization_member($1,$2,$3)',[org,contributor,'contributor']);
const cycle=(await db.query('SELECT public.create_organization_cycle($1,$2) id',[org,'FY2026'])).rows[0].id;
await denied('manual team duplicate IDs',()=>db.query('SELECT public.assign_organization_section_selected($1,$2,$3,$4,$5)',[cycle,contributor,'legal',[rows[0].id,rows[0].id],2]));
await denied('manual team count mismatch',()=>db.query('SELECT public.assign_organization_section_selected($1,$2,$3,$4,$5)',[cycle,contributor,'legal',[rows[0].id,rows[2].id],3]));
await denied('manual team invalid ID',()=>db.query('SELECT public.assign_organization_section_selected($1,$2,$3,$4,$5)',[cycle,contributor,'legal',[rows[0].id,'MADE-UP'],2]));
const section=(await db.query('SELECT public.assign_organization_section_selected($1,$2,$3,$4,$5) id',[cycle,contributor,'legal',selected.map(r=>r.id),3])).rows[0].id;
const actual=(await db.query('SELECT question_snapshot FROM public.organization_assessment_sections WHERE id=$1',[section])).rows[0].question_snapshot;
assert.deepEqual(actual.map(q=>q.id),selected.map(r=>r.id));
await asUser(outsider);
await denied('unprivileged user assigns selected team section',()=>db.query('SELECT public.assign_organization_section_selected($1,$2,$3,$4,$5)',[cycle,outsider,'finance',['FAKE'],1]));
assert.equal((await db.query('SELECT * FROM public.organization_assessment_sections WHERE id=$1',[section])).rows.length,0);
await asUser(contributor);
const own=(await db.query('SELECT question_snapshot FROM public.organization_assessment_sections WHERE id=$1',[section])).rows[0];
assert.deepEqual(own.question_snapshot.map(q=>q.id),selected.map(r=>r.id));
console.log('PASS team member sees only a frozen server-selected question set');
await privileged();
assert.equal((await db.query('SELECT count(*)::int n FROM public.assessments WHERE id=$1',[assessmentId])).rows[0].n,1);
await db.close();
console.log('PASS manual question selection, account isolation, frozen snapshots, company assignment');
