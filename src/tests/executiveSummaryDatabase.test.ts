import {it} from 'vitest';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

// Exercise the actual deployed clean baseline, not a simplified blueprint schema.
const ADMIN='00000000-0000-4000-8000-000000000011';
const OWNER='00000000-0000-4000-8000-000000000012';
const OTHER='00000000-0000-4000-8000-000000000013';
const ID='00000000-0000-4000-8000-000000000014';
const DRAFT='00000000-0000-4000-8000-000000000015';
const SECOND='00000000-0000-4000-8000-000000000016';
const remarks='Executive observation: validate the evidence.\nAgree the next steps with management.';
const migration=(name:string)=>readFile(new URL(`../../supabase/migrations/${name}`,import.meta.url),'utf8');

it('preserves legacy edits, authorizes and audits remarks, and requires a current PDF for release',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
      CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}',raw_app_meta_data jsonb DEFAULT '{}');
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      GRANT USAGE ON SCHEMA auth TO anon,authenticated;
      CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; GRANT USAGE ON SCHEMA storage TO authenticated;
      GRANT SELECT ON storage.objects TO authenticated;
      GRANT USAGE ON SCHEMA public TO anon,authenticated;
      SELECT set_config('request.jwt.claim.role','service_role',false);`);
    await db.exec(await migration('20261109000000_clean_schema.sql'));
    await db.exec(`INSERT INTO auth.users(id,email) VALUES ('${ADMIN}','admin@example.test'),('${OWNER}','owner@example.test'),('${OTHER}','other@example.test');
      UPDATE public.profiles SET role='admin' WHERE id='${ADMIN}';`);
    const original={id:ID,type:'detailed',stage:'submitted',questionSnapshot:[{id:'Q1'}],answers:{Q1:{value:2}}};
    await db.query(`INSERT INTO public.assessments(id,owner_id,stage,data) VALUES ($1,$2,'submitted',$3)`,[ID,OWNER,JSON.stringify(original)]);
    await db.query(`INSERT INTO public.assessments(id,owner_id,stage,data) VALUES ($1,$2,'draft',$3)`,[DRAFT,OWNER,JSON.stringify({...original,id:DRAFT,stage:'draft'})]);
    await db.query(`INSERT INTO public.assessments(id,owner_id,stage,data) VALUES ($1,$2,'submitted',$3)`,[SECOND,OWNER,JSON.stringify({...original,id:SECOND})]);
    const asUser=async(id:string,role='authenticated')=>{
      await db.exec('RESET ROLE');
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",[id,role]);
      await db.exec(`SET ROLE ${role}`);
    };
    const asOwner=async()=>{await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','service_role',false)");};
    const edit=async(status:string,revision:number)=> (await db.query<{revision:number}>('SELECT public.save_assessment_blueprint_edit($1,$2,$3,$4) AS revision',[ID,'rec-Q1',JSON.stringify({action:'Review controls',suggestedOwner:'Management',timeframe:'31–60 days',status}),revision])).rows[0].revision;
    const save=async(text:string|null,revision:number,id=ID)=> (await db.query<{revision:number}>('SELECT public.save_assessment_executive_summary_remarks($1,$2,$3) AS revision',[id,text,revision])).rows[0].revision;
    const read=async()=> (await db.query<{edits:Record<string,{status:string}>;revision:number;executive_summary_remarks:string}>('SELECT edits,revision,executive_summary_remarks FROM public.assessment_blueprint_edits WHERE assessment_id=$1',[ID])).rows;
    // Existing completed recommendations remain byte-for-byte in the database.
    await asUser(ADMIN); assert.equal(await edit('Done',0),1);
    await asOwner(); await db.exec(await migration('20261203000000_executive_summary_remarks.sql'));
    await asUser(ADMIN); assert.equal((await read())[0].edits['rec-Q1'].status,'Done');
    // Remarks can be the very first consultant edit on an assessment.
    assert.equal(await save('First consultant review',0,SECOND),1);
    assert.equal(await save('',1,SECOND),2);
    const second=await db.query<{edits:object;executive_summary_remarks:string}>('SELECT edits,executive_summary_remarks FROM public.assessment_blueprint_edits WHERE assessment_id=$1',[SECOND]);
    assert.deepEqual(second.rows[0],{edits:{},executive_summary_remarks:''});
    assert.equal(await save(remarks,1),2); assert.equal(await save(remarks,2),2);
    await assert.rejects(save('stale',1),/updated elsewhere/);
    await assert.rejects(save('x'.repeat(4001),2),/4000/);
    await assert.rejects(save(null,2),/4000/);
    await assert.rejects(save('draft remarks',0,DRAFT),/submitted assessment/);
    await assert.rejects(edit('Unknown status',2),/Only valid/);
    assert.equal(await edit('To be Reviewed',2),3); assert.equal(await edit('Completed',3),4);
    assert.equal((await read())[0].executive_summary_remarks,remarks);
    await assert.rejects(db.query('UPDATE public.assessment_blueprint_edits SET executive_summary_remarks=$1 WHERE assessment_id=$2',['bypass',ID]),/permission denied/);
    await asUser(OWNER); assert.equal((await read()).length,0);
    await assert.rejects(save('forged remarks',4),/Only TSG administrators/);
    await asUser(OTHER); assert.equal((await read()).length,0);
    await assert.rejects(save('forged remarks',4),/Only TSG administrators/);
    await asUser(OWNER,'anon'); await assert.rejects(save('forged remarks',4),/permission denied/);
    // Existing release mechanism must reject a report indexed before remarks changed.
    await asOwner(); await db.query('INSERT INTO public.reports(assessment_id,owner_id,storage_path,blueprint_revision,consultant_reviewed_pdf) VALUES($1,$2,$3,1,true)',[ID,OWNER,'test/stale.pdf']);
    await asUser(ADMIN); await assert.rejects(db.query('SELECT public.set_assessment_review_status($1,true)',[ID]),/current consultant-reviewed PDF/);
    await asOwner(); await db.query('UPDATE public.reports SET blueprint_revision=4 WHERE assessment_id=$1',[ID]);
    await asUser(ADMIN); await db.query('SELECT public.set_assessment_review_status($1,true)',[ID]);
    await assert.rejects(save('new remarks',4),/Withdraw/); await assert.rejects(edit('Proposed',4),/Withdraw/);
    await asUser(OWNER); assert.equal((await read())[0].executive_summary_remarks,remarks);
    await assert.rejects(save('forged remarks',4),/Only TSG administrators/);
    assert.equal((await db.query('SELECT * FROM public.assessment_blueprint_edit_history')).rows.length,0);
    await asUser(OTHER); assert.equal((await read()).length,0);
    await asUser(ADMIN); await db.query('SELECT public.set_assessment_review_status($1,false)',[ID]);
    assert.equal(await save('',4),5); assert.equal((await read())[0].edits['rec-Q1'].status,'Completed');
    const history=await db.query<{recommendation_id:string;new_edit:{remarks:string};revision:number}>('SELECT recommendation_id,new_edit,revision FROM public.assessment_blueprint_edit_history WHERE assessment_id=$1 ORDER BY revision',[ID]);
    assert.equal(history.rows.length,5); assert.deepEqual(history.rows[1],{recommendation_id:'executive-summary',new_edit:{remarks},revision:2});
    assert.equal(history.rows[4].new_edit.remarks,'');
    assert.deepEqual((await db.query<{data:unknown}>('SELECT data FROM public.assessments WHERE id=$1',[ID])).rows[0].data,original);
    await assert.rejects(db.query('SELECT public.set_assessment_review_status($1,true)',[ID]),/current consultant-reviewed PDF/);
    await asUser(OWNER); assert.equal((await read()).length,0);
  }finally{await db.close();}
},30000);
