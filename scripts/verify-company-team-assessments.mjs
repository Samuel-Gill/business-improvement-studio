import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
const db=new PGlite();
const admin='00000000-0000-4000-8000-000000000001';
const lead='00000000-0000-4000-8000-000000000002';
const hr='00000000-0000-4000-8000-000000000003';
const outsider='00000000-0000-4000-8000-000000000004';
const tech='00000000-0000-4000-8000-000000000005';
const folder=new URL('../supabase/migrations/',import.meta.url);
const setup=`CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN BYPASSRLS;CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}',raw_app_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated; CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO authenticated;GRANT SELECT ON storage.objects TO authenticated;GRANT USAGE ON SCHEMA public TO anon,authenticated;
SELECT set_config('request.jwt.claim.role','service_role',false);`;
await db.exec(setup);
for(const file of (await readdir(folder)).filter(f=>f.endsWith('.sql')).sort()){
  try{await db.exec(await readFile(new URL(file,folder),'utf8'));}catch(e){console.error('MIGRATION FAILED',file, e.message);throw e;}
}
await db.exec(`INSERT INTO auth.users(id,email) VALUES('${admin}','admin@example.test'),('${lead}','lead@example.test'),('${hr}','hr@example.test'),('${outsider}','outsider@example.test'),('${tech}','tech@example.test');
UPDATE public.profiles SET role='admin' WHERE id='${admin}';`);
async function user(id){await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id]);await db.exec('SET ROLE authenticated');}
async function owner(){await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','service_role',false)");}
async function expectFail(description,fn){try{await fn();throw new Error('Security failure: '+description);}catch(e){if(e.message.startsWith('Security failure:'))throw e;console.log('PASS rejected',description, e.message.slice(0,110));}}
await user(hr);await expectFail('contributor creates organization',()=>db.query("SELECT public.create_client_organization('Evil Co','Manufacturing')"));
await user(admin);const org=(await db.query("SELECT public.create_client_organization('Example Co','Manufacturing') id")).rows[0].id;
await db.query('SELECT public.add_organization_member($1,$2,$3)',[org,lead,'company_admin']);
await db.query('SELECT public.add_organization_member($1,$2,$3)',[org,hr,'contributor']);
await db.query('SELECT public.add_organization_member($1,$2,$3)',[org,tech,'contributor']);
const cycle=(await db.query('SELECT public.create_organization_cycle($1,$2) id',[org,'Q1 Business Assessment'])).rows[0].id;
const section=(await db.query('SELECT public.assign_organization_section($1,$2,$3,$4) id',[cycle,hr,'legal',3])).rows[0].id;
const technicalSection=(await db.query('SELECT public.assign_organization_section($1,$2,$3,$4) id',[cycle,tech,'technology',2])).rows[0].id;
await expectFail('duplicate domain assignment',()=>db.query('SELECT public.assign_organization_section($1,$2,$3,$4)',[cycle,hr,'legal',3]));
await user(outsider);const foreign=(await db.query('SELECT * FROM public.organization_assessment_sections')).rows; if(foreign.length)throw Error('Outsider sees sections');
const hiddenCompanies=(await db.query('SELECT * FROM public.client_organizations')).rows;if(hiddenCompanies.length)throw Error('Outsider sees company names');
await expectFail('outsider sees team directory',()=>db.query('SELECT * FROM public.company_team_directory($1)',[org]));
await expectFail('outsider saves team answers',()=>db.query('SELECT public.save_organization_section($1,$2,false)',[section,'{}']));
await user(hr);const rows=(await db.query('SELECT * FROM public.organization_assessment_sections')).rows;if(rows.length!==1)throw Error('Assigned section not visible');
const question=rows[0].question_snapshot[0];
await expectFail('contributor sees company directory',()=>db.query('SELECT * FROM public.company_team_directory($1)',[org]));
await expectFail('contributor records company authorization',()=>db.query('SELECT public.record_organization_authorization()'));
let answers={};for(const q of rows[0].question_snapshot){answers[q.id]={value:'Established',updatedAt:new Date().toISOString()};}
await expectFail('forged unassigned question',()=>db.query('SELECT public.save_organization_section($1,$2,false)',[section,JSON.stringify({'FAKE-01':{value:'Established'}})]));
await db.query('SELECT public.save_organization_section($1,$2,false)',[section,JSON.stringify(answers)]);
await db.query('SELECT public.save_organization_section($1,$2,true)',[section,JSON.stringify(answers)]);
await expectFail('rewrite submitted section',()=>db.query('SELECT public.save_organization_section($1,$2,false)',[section,'{}']));
await user(lead);
const team=(await db.query('SELECT * FROM public.company_team_directory($1)',[org])).rows; if(team.length!==3)throw Error('Company team directory should contain three members');
const visible=(await db.query('SELECT * FROM public.organization_assessment_sections')).rows;if(visible.length!==2)throw Error('Company admin cannot review all two team sections');
await expectFail('company administrator cannot overwrite HR answers',()=>db.query('SELECT public.save_organization_section($1,$2,false)',[section,'{}']));
await expectFail('submit without consent',()=>db.query('SELECT public.submit_organization_cycle($1)',[cycle]));
await db.query('INSERT INTO public.organization_profiles(owner_id,data) VALUES($1,$2)',[lead,JSON.stringify({organizationName:'Example Co',industry:'Manufacturing',numberOfLocations:1,contactPerson:'Lead',contactEmail:'lead@example.test',assessmentType:'detailed',consent:true,ein:'12-3456789'})]);
await db.query('SELECT public.record_organization_authorization()');
await expectFail('company submission blocked while Technical section open',()=>db.query('SELECT public.submit_organization_cycle($1)',[cycle]));
await user(tech);
const techRows=(await db.query('SELECT * FROM public.organization_assessment_sections')).rows;if(techRows.length!==1||techRows[0].id!==technicalSection)throw Error('Technical contributor sees other teams');
const summary=(await db.query('SELECT public.get_company_profile_summary() AS summary')).rows[0].summary;
if(summary.ein||summary.contactEmail||summary.contactPerson||summary.organizationName!=='Example Co')throw Error('Team profile disclosed private company contacts');
const techAnswers=Object.fromEntries(techRows[0].question_snapshot.map(q=>[q.id,{value:'Established',updatedAt:new Date().toISOString()}]));
await db.query('SELECT public.save_organization_section($1,$2,true)',[technicalSection,JSON.stringify(techAnswers)]);
await user(lead);
const final=(await db.query('SELECT public.submit_organization_cycle($1) id',[cycle])).rows[0].id;
console.log('FINAL',final);
await owner(); const assessment=(await db.query('SELECT * FROM public.assessments WHERE id=$1',[final])).rows[0];
if(assessment.data.questionSnapshot.length!==5||assessment.data.answers[question.id]?.value!=='Established'||assessment.owner_id!==lead||assessment.data.selectedDomains.length!==2||assessment.data.company.ein)throw Error('Incorrect final company report');
const notifications=(await db.query('SELECT kind FROM public.assessment_notifications WHERE assessment_id=$1',[final])).rows;
if(notifications.length!==2)throw Error('Expected exactly one reportable submission with two email kinds');
console.log('PASS full company flow, two independent team sections, one canonical assessment, two normal notifications',assessment.data.questionSnapshot.length);
await user(hr);const ownReports=(await db.query('SELECT * FROM public.assessments WHERE id=$1',[final])).rows;if(ownReports.length)throw Error('Contributor can view company report');
const fake=crypto.randomUUID();await expectFail('company contributor creates legacy assessment',()=>db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',[fake,hr,'draft',JSON.stringify({id:fake,stage:'draft',selectedDomains:['legal'],questionSnapshot:[question],type:'detailed'})]));
await user(lead);const ownFinal=(await db.query('SELECT id FROM public.assessments WHERE id=$1',[final])).rows;if(ownFinal.length!==1)throw Error('Company administrator cannot view its final assessment');
await expectFail('duplicate company submission',()=>db.query('SELECT public.submit_organization_cycle($1)',[cycle]));
const deleteResult=await db.query('DELETE FROM public.assessments WHERE id=$1 RETURNING id',[final]);if(deleteResult.rows.length)throw Error('Company administrator deleted submitted report');
await user(admin);await expectFail('TSG admin cannot accidentally delete consolidated report',()=>db.query('DELETE FROM public.assessments WHERE id=$1',[final]));
console.log('PASS row security, privacy redaction, immutable final report, no duplicate report creation');
await db.close();
