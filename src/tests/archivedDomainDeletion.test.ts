import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {readdir} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import {ADMIN,CLIENT,OTHER,asOwner,asUser,createStudioDatabase,migrationText} from './helpers/studioDatabase';

const DOMAIN='custom-deletion-test';

let db:PGlite;
async function total(sql:string,params:unknown[]=[]){
  return (await db.query<{n:number}>(sql,params)).rows[0].n;
}
async function prepareArea(){
  await asUser(db,ADMIN);
  await db.query('INSERT INTO public.assessment_domains(id,label,position) VALUES($1,$2,50)',[DOMAIN,'Custom Deletion Test']);
  const original=(await db.query<{content:Record<string,unknown>}>('SELECT content FROM public.question_bank WHERE id=$1',['FIN-01'])).rows[0].content;
  const content={...original,id:'CUSTOM-DELETE-01',domain:DOMAIN,domainElementId:'business-process',domainElementName:'Business Process'};
  await db.query('INSERT INTO public.question_bank(id,content,position) VALUES($1,$2,999999)',[content.id,JSON.stringify(content)]);
  await db.query('INSERT INTO public.master_data_objects(id,domain_id,category_id,name) VALUES($1,$2,$3,$4)',
    ['custom-delete-object',DOMAIN,'finance-accounting','Custom object']);
  await db.query('INSERT INTO public.client_assessment_scopes(owner_id,domain_ids) VALUES($1,$2)',[CLIENT,['finance',DOMAIN]]);
  await asOwner(db);
  const submittedId=crypto.randomUUID(),draftId=crypto.randomUUID();
  for(const [id,stage] of [[submittedId,'submitted'],[draftId,'draft']] as const){
    const data={id,type:'detailed',stage,selectedDomains:[DOMAIN],domainNames:{[DOMAIN]:'Custom Deletion Test'},questionSnapshot:[content],
      answers:{[content.id]:{value:'Established'}},updatedAt:new Date().toISOString()};
    await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',
      [id,CLIENT,stage,JSON.stringify(data)]);
  }
  await db.query('INSERT INTO public.reports(assessment_id,owner_id,storage_path) VALUES($1,$2,$3)',
    [submittedId,CLIENT,'historical/custom-report.pdf']);
  await asUser(db,ADMIN);
  return {submittedId,draftId,content};
}

beforeAll(async()=>{
  db=await createStudioDatabase();
  await db.exec(await migrationText());
  const names=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql')&&name>'20261022000000_consultations_and_maturity_insights.sql').sort();
  for(const name of names)await db.exec(await migrationText(name));
});
afterAll(async()=>{await db?.close();});

describe('permanent deletion of archived custom assessment areas',()=>{
  it('enforces archive-first, preserves assessment history, and removes retired bank/object references',async()=>{
    const {submittedId,draftId,content}=await prepareArea();
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',[DOMAIN]))
      .rejects.toThrow(/Archive this assessment area/);
    await db.query('SELECT public.archive_custom_assessment_domain($1,false)',[DOMAIN]);
    expect(await total('SELECT count(*)::integer n FROM public.question_bank WHERE active AND content->>\'domain\'=$1',[DOMAIN])).toBe(0);
    const result=await db.query<{deleted:{deletedQuestions:number;deletedDataObjects:number}}>(
      'SELECT public.delete_archived_assessment_domain($1) AS deleted',[DOMAIN]);
    expect(result.rows[0].deleted).toEqual({deletedQuestions:1,deletedDataObjects:1});
    expect(await total('SELECT count(*)::integer n FROM public.assessment_domains WHERE id=$1',[DOMAIN])).toBe(0);
    expect(await total('SELECT count(*)::integer n FROM public.question_bank WHERE id=$1',[content.id])).toBe(0);
    expect(await total('SELECT count(*)::integer n FROM public.master_data_objects WHERE domain_id=$1',[DOMAIN])).toBe(0);
    expect(await total('SELECT count(*)::integer n FROM public.client_assessment_scopes WHERE $1=ANY(domain_ids)',[DOMAIN])).toBe(0);
    expect(await total('SELECT count(*)::integer n FROM public.process_catalog WHERE id=$1',['finance-accounting'])).toBe(1);
    const records=(await db.query<{id:string;data:Record<string,unknown>}>('SELECT id,data FROM public.assessments WHERE id=$1 OR id=$2',[submittedId,draftId])).rows;
    expect(records).toHaveLength(2);
    for(const record of records){
      expect(record.data.selectedDomains).toEqual([DOMAIN]);
      expect(record.data.questionSnapshot).toEqual([content]);
      expect(record.data.answers).toEqual({[content.id]:{value:'Established'}});
    }
    expect(await total('SELECT count(*)::integer n FROM public.reports WHERE assessment_id=$1',[submittedId])).toBe(1);
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',[DOMAIN]))
      .rejects.toThrow(/no longer exists/);
  });

  it('restricts RPC to active admins and rejects built-in or still-active areas',async()=>{
    await asUser(db,ADMIN);
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',['finance']))
      .rejects.toThrow(/Built-in/);
    await db.query("INSERT INTO public.assessment_domains(id,label,position,active) VALUES('custom-admin-test','Admin Area',51,false)");
    await asUser(db,CLIENT);
    await expect(db.query('DELETE FROM public.assessment_domains WHERE id=$1',['custom-admin-test']))
      .rejects.toThrow(/permission denied/);
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',['custom-admin-test']))
      .rejects.toThrow(/administrator/);
    await asUser(db,OTHER);
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',['custom-admin-test']))
      .rejects.toThrow(/administrator/);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=false WHERE id=$1',[ADMIN]);
    await asUser(db,ADMIN);
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',['custom-admin-test']))
      .rejects.toThrow(/administrator/);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[ADMIN]);
    await asUser(db,ADMIN);
    await db.query('SELECT public.delete_archived_assessment_domain($1)',['custom-admin-test']);
    await asOwner(db);
    expect(await total('SELECT count(*)::integer n FROM public.assessment_domains WHERE id=$1',['custom-admin-test'])).toBe(0);
  });

  it('refuses deletion while retired questions in another area still reference its questions',async()=>{
    await asUser(db,ADMIN);
    await db.query("INSERT INTO public.assessment_domains(id,label,position) VALUES('custom-linked-test','Linked Area',52)");
    const base=(await db.query<{content:Record<string,unknown>}>('SELECT content FROM public.question_bank WHERE id=$1',['FIN-01'])).rows[0].content;
    await db.query('INSERT INTO public.question_bank(id,content,position) VALUES($1,$2,999999)',
      ['CUSTOM-LINKED-01',JSON.stringify({...base,id:'CUSTOM-LINKED-01',domain:'custom-linked-test',domainElementId:'business-process',domainElementName:'Business Process'})]);
    await db.query('SELECT public.archive_custom_assessment_domain($1,false)',['custom-linked-test']);
    // A retired, cross-area question may still be restored; do not leave a dangling rule.
    await db.query('INSERT INTO public.question_bank(id,content,position,active) VALUES($1,$2,999998,false)',
      ['CUSTOM-LINKED-DEPENDENT',JSON.stringify({...base,id:'CUSTOM-LINKED-DEPENDENT',domainElementId:'business-process',domainElementName:'Business Process',conditionalRules:[{questionId:'CUSTOM-LINKED-01',operator:'equals',value:'Established'}]})]);
    await expect(db.query('SELECT public.delete_archived_assessment_domain($1)',['custom-linked-test']))
      .rejects.toThrow(/conditional dependency/);
    expect(await total("SELECT count(*)::integer n FROM public.question_bank WHERE id='CUSTOM-LINKED-01'")).toBe(1);
    // Question deletion is only permitted through the privileged RPC; clean up via service role.
    await asOwner(db);
    await db.query("DELETE FROM public.question_bank WHERE id='CUSTOM-LINKED-DEPENDENT'");
    await asUser(db,ADMIN);
    await db.query('SELECT public.delete_archived_assessment_domain($1)',['custom-linked-test']);
    expect(await total("SELECT count(*)::integer n FROM public.question_bank WHERE id='CUSTOM-LINKED-01'")).toBe(0);
  });
});
