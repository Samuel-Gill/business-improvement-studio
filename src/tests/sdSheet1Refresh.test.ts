import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {readdir} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import source from '../../data/sd_sheet1_refresh_source.json';
import {createAssessment, validateQuestionBank} from '../services/assessmentService';
import type {AssessmentQuestion, AssessmentRecord, CompanyInfo} from '../types/assessment';
import {CLIENT, NEW_MIGRATION, createStudioDatabase, migrationText} from './helpers/studioDatabase';

const FILE='20261105000000_replace_sd_sheet1_questions.sql';
const BATCH=source.importBatch;
type BankRow={id:string;active:boolean;position:number;content:AssessmentQuestion & {
  importBatch?:string;sourceRecordId?:string;sourceSheet?:string;
}};
const company:CompanyInfo={organizationName:'SD Test Company',industry:'Retail',
  contactPerson:'Test Owner',contactEmail:'sd@example.test',assessmentType:'detailed',consent:true};
async function bank(db:PGlite){
  return (await db.query<BankRow>('SELECT id,active,position,content FROM public.question_bank ORDER BY id')).rows;
}
async function priorDb(){
  const db=await createStudioDatabase();
  const files=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql')&&name>=NEW_MIGRATION&&name<FILE).sort();
  for(const name of files)await db.exec(await migrationText(name));
  return db;
}

describe('Sales & Distribution Sheet1 complete question-bank replacement',()=>{
  let db:PGlite;
  let old:BankRow[];
  let current:BankRow[];
  let historical:AssessmentRecord;
  beforeAll(async()=>{
    db=await priorDb();
    old=await bank(db);
    historical=createAssessment(company,'detailed',{},old.filter(q=>q.active).map(q=>q.content),['sales-distribution']);
    await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',
      [historical.id,CLIENT,'draft',JSON.stringify(historical)]);
    await db.exec(await migrationText(FILE));
    current=await bank(db);
  },120000);
  afterAll(async()=>{await db?.close();});

  it('imports exactly the 80 Process, 40 Master Data and 10 Integration questions verbatim',()=>{
    const imported=current.filter(q=>q.content.importBatch===BATCH);
    expect(imported).toHaveLength(130);
    expect(new Set(source.questions.map(q=>q.id)).size).toBe(130);
    expect(imported.filter(q=>q.content.domainElementId==='business-process')).toHaveLength(80);
    expect(imported.filter(q=>q.content.domainElementId==='master-data')).toHaveLength(40);
    expect(imported.filter(q=>q.content.domainElementId==='integration')).toHaveLength(10);
    for(const item of source.questions){
      const question=imported.find(q=>q.id===item.id);
      expect(question?.active).toBe(true);
      expect(question?.content).toMatchObject({id:item.id,question:item.question,
        sourceRecordId:item.sourceId,sourceSheet:'Sheet1',domainElementId:item.element,
        domain:item.element==='integration'?'integration':'sales-distribution',
        responseType:'maturity',required:true,detailedAssessment:true});
    }
    expect(validateQuestionBank(imported.map(q=>q.content),true)).toEqual([]);
  });

  it('permanently deletes the legacy SD bank but leaves unrelated records unchanged',()=>{
    const toRemove=old.filter(q=>q.content.domain==='sales-distribution'
      || (q.content.domain==='integration'&&q.id.startsWith('SD-INT-')));
    expect(toRemove).toHaveLength(130);
    expect(toRemove.filter(q=>q.content.domain==='sales-distribution')).toHaveLength(120);
    expect(toRemove.filter(q=>q.id.startsWith('SD-INT-'))).toHaveLength(10);
    for(const row of toRemove)expect(current.find(q=>q.id===row.id)).toBeUndefined();
    for(const row of old.filter(q=>!toRemove.some(deleted=>deleted.id===q.id))){
      expect(current.find(q=>q.id===row.id)).toEqual(row);
    }
    expect(current.length).toBe(old.length);
  });

  it('keeps existing draft question snapshots unchanged, and new assessments see the replacement',async()=>{
    const snapshot=(await db.query<{data:AssessmentRecord}>(
      'SELECT data FROM public.assessments WHERE id=$1',[historical.id])).rows[0].data;
    expect(snapshot).toEqual(historical);
    expect(snapshot.questionSnapshot.some(q=>q.id==='SD-001')).toBe(true);
    const available=current.filter(q=>q.active).map(q=>q.content);
    const detailed=createAssessment(company,'detailed',{},available,['sales-distribution']);
    expect(detailed.questionSnapshot).toHaveLength(120);
    expect(detailed.questionSnapshot.every(q=>q.id.startsWith('SDR2-'))).toBe(true);
    // Integration remains a separately assigned domain, as in the existing app.
    const combined=createAssessment(company,'detailed',{},available,['sales-distribution','integration']);
    expect(combined.questionSnapshot.filter(q=>q.id.startsWith('SDR2-INT-'))).toHaveLength(10);
  });

  it('repeated application does not duplicate or reactivate administratively retired questions',async()=>{
    await db.exec(await migrationText(FILE));
    expect(await bank(db)).toEqual(current);
    await db.exec("UPDATE public.question_bank SET active=false WHERE id='SDR2-001'");
    await db.exec(await migrationText(FILE));
    expect((await bank(db)).find(q=>q.id==='SDR2-001')?.active).toBe(false);
  });

  it('rejects conflicting question IDs without deleting existing records',async()=>{
    const isolated=await priorDb();
    try{
      await isolated.exec(`INSERT INTO public.question_bank(id,position,active,content)
        SELECT 'SDR2-001',99999,true,jsonb_set(content,'{id}','"SDR2-001"'::jsonb)
        FROM public.question_bank WHERE id='HRP-01-01'`);
      await expect(isolated.exec(await migrationText(FILE)))
        .rejects.toThrow(/question ID collision/);
      await isolated.exec('ROLLBACK');
      expect((await bank(isolated)).some(q=>q.id==='SD-001')).toBe(true);
    }finally{await isolated.close();}
  },120000);

  it('rejects a cross-domain conditional reference and rolls back the entire replacement',async()=>{
    const isolated=await priorDb();
    try{
      await isolated.exec(`UPDATE public.question_bank SET content=jsonb_set(content,
         '{conditionalRules}', '[{"questionId":"SD-001","operator":"equals","value":"Established"}]'::jsonb)
         WHERE id='HRP-01-01'`);
      await expect(isolated.exec(await migrationText(FILE)))
        .rejects.toThrow(/Another question depends/);
      await isolated.exec('ROLLBACK');
      expect((await bank(isolated)).some(q=>q.id==='SD-001')).toBe(true);
      expect((await bank(isolated)).some(q=>q.id==='SDR2-001')).toBe(false);
    }finally{await isolated.close();}
  },120000);
});
