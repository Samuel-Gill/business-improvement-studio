import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {readdir} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import source from '../../data/technical_process_source.json';
import {createAssessment,validateQuestionBank} from '../services/assessmentService';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo} from '../types/assessment';
import {CLIENT,NEW_MIGRATION,createStudioDatabase,migrationText} from './helpers/studioDatabase';
const FILE='20261106000000_refresh_technical_process_assessment.sql';
const BATCH='tsg-technical-process-20261025';
type Row={id:string;active:boolean;position:number;content:AssessmentQuestion & {importBatch?:string;sourceRecordId?:string;sourceCriticality?:string;sourceExpectedEvidence?:string;sourceRow?:number;}};
const company:CompanyInfo={organizationName:'Technical Test',industry:'IT',contactPerson:'Test User',contactEmail:'tech@example.test',assessmentType:'detailed',consent:true};
async function rows(db:PGlite){return (await db.query<Row>('SELECT id,active,position,content FROM public.question_bank ORDER BY id')).rows;}
async function beforeImport(){
  const db=await createStudioDatabase();
  const previous=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(file=>file.endsWith('.sql')&&file>=NEW_MIGRATION&&file<FILE).sort();
  for(const file of previous)await db.exec(await migrationText(file));
  return db;
}
describe('Technical Infrastructure Process Assessment workbook import and domain rename',()=>{
  let db:PGlite,old:Row[],now:Row[],historical:AssessmentRecord;
  beforeAll(async()=>{
    db=await beforeImport();
    old=await rows(db);
    historical=createAssessment(company,'detailed',{},old.filter(q=>q.active).map(q=>q.content),['technology']);
    await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',
      [historical.id,CLIENT,'draft',JSON.stringify(historical)]);
    await db.exec(await migrationText(FILE));
    now=await rows(db);
  },120000);
  afterAll(async()=>{await db?.close();});

  it('renames the existing domain, retaining ID technology and client scopes',async()=>{
    const domain=await db.query<{id:string;label:string;active:boolean}>(
      "SELECT id,label,active FROM public.assessment_domains WHERE id='technology'");
    expect(domain.rows).toEqual([{id:'technology',label:'Technical',active:true}]);
  });
  it('imports all 151 original questions, 22 process categories, 151 controls',async()=>{
    const imported=now.filter(q=>q.content.importBatch===BATCH);
    expect(imported).toHaveLength(151);
    expect(new Set(source.map(q=>q.businessProcess)).size).toBe(22);
    expect(new Set(imported.map(q=>q.content.processCategoryId)).size).toBe(22);
    for(const item of source){
      const actual=imported.find(q=>q.id===`TSG-${item.id}`);
      expect(actual?.active).toBe(true);
      expect(actual?.content).toMatchObject({question:item.question,sourceRecordId:item.id,
        sourceRow:item.sourceRow,sourceCriticality:item.criticality,
        sourceExpectedEvidence:item.evidence,weight:item.weight,
        domain:'technology',domainElementId:'business-process',
        processCategoryName:item.businessProcess,subprocessName:item.processControl,
        responseType:'maturity',required:true,detailedAssessment:true});
    }
    expect(validateQuestionBank(imported.map(q=>q.content),true)).toEqual([]);
    const groups=await db.query("SELECT count(*)::int AS n FROM public.process_catalog WHERE id LIKE 'tsg-tech-bp-%'");
    expect(groups.rows[0]).toEqual({n:22});
    const controls=await db.query("SELECT count(*)::int AS n FROM public.process_catalog WHERE id LIKE 'tsg-tech-ctl-%'");
    expect(controls.rows[0]).toEqual({n:151});
  });
  it('retires older Technology questions, retaining all historical records',async()=>{
    const original=old.filter(q=>q.content.domain==='technology');
    expect(original.length).toBeGreaterThan(0);
    for(const entry of original){
      expect(now.find(q=>q.id===entry.id)?.active).toBe(false);
      expect(now.find(q=>q.id===entry.id)?.content).toEqual(entry.content);
    }
    for(const entry of old.filter(q=>q.content.domain!=='technology'))expect(now.find(q=>q.id===entry.id)).toEqual(entry);
    expect((await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[historical.id])).rows[0].data).toEqual(historical);
    expect(now.length).toBe(old.length+151);
    const newAssessment=createAssessment(company,'detailed',{},now.filter(q=>q.active).map(q=>q.content),['technology']);
    expect(newAssessment.questionSnapshot).toHaveLength(151);
  });
  it('does not reactivate retired imports or archive custom questions on replay',async()=>{
    await db.exec("UPDATE public.question_bank SET active=false WHERE id='TSG-TI-01-01'");
    await db.exec(`INSERT INTO public.question_bank(id,position,active,content)
      SELECT 'TECH-CUSTOM-1',max(position)+1,true,
        jsonb_set(jsonb_set(min(content::text)::jsonb,'{id}','"TECH-CUSTOM-1"'::jsonb),'{question}','"Custom technical question?"'::jsonb)
      FROM public.question_bank WHERE id='TSG-TI-01-02'`);
    await db.exec(await migrationText(FILE));
    const after=await rows(db);
    expect(after.find(q=>q.id==='TSG-TI-01-01')?.active).toBe(false);
    expect(after.find(q=>q.id==='TECH-CUSTOM-1')?.active).toBe(true);
    expect(after.length).toBe(now.length+1);
  });
  it('rejects an occupied question ID without touching the original bank',async()=>{
    const other=await beforeImport();
    try{
      await other.exec(`INSERT INTO public.question_bank(id,position,active,content)
        SELECT 'TSG-TI-01-01',max(position)+1,true,
          jsonb_set(min(content::text)::jsonb,'{id}','"TSG-TI-01-01"'::jsonb)
        FROM public.question_bank WHERE id='HRP-01-01'`);
      await expect(other.exec(await migrationText(FILE))).rejects.toThrow(/question ID conflict/);
      await other.exec('ROLLBACK');
      expect((await rows(other)).some(q=>q.id==='TEC-01')).toBe(true);
    }finally{await other.close();}
  },120000);
});

describe('Technical workbook import failure safeguards',()=>{
  it('aborts atomically if another domain depends on an old Technical question',async()=>{
    const db=await beforeImport();
    try{
      await db.exec(`UPDATE public.question_bank SET content=jsonb_set(content,'{conditionalRules}',
        '[{"questionId":"TEC-01","operator":"equals","value":"Established"}]'::jsonb)
        WHERE id='HRP-01-01'`);
      await expect(db.exec(await migrationText(FILE))).rejects.toThrow(/depends on an old Technical question/);
      await db.exec('ROLLBACK');
      const existing=await rows(db);
      expect(existing.find(q=>q.id==='TEC-01')?.active).toBe(true);
      expect(existing.some(q=>q.id==='TSG-TI-01-01')).toBe(false);
    }finally{await db.close();}
  },120000);
});
