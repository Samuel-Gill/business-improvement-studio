import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import type {PGlite} from '@electric-sql/pglite';
import {readdir} from 'node:fs/promises';
import {createBusinessAssessment} from '../services/assessmentService';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo} from '../types/assessment';
import {CLIENT,NEW_MIGRATION,createStudioDatabase,migrationText} from './helpers/studioDatabase';

const IMPORT='20261028000000_hr_content_questions.sql';
const ARCHIVE='20261030000000_archive_legacy_hr_questions.sql';
const BATCH='tsg-hr-content-20261021';
type QuestionRow={id:string;active:boolean;position:number;updated_at:string;content:AssessmentQuestion & {importBatch?:string}};
const company:CompanyInfo={organizationName:'Historical HR client',industry:'Services',contactPerson:'Client',
  contactEmail:'client@example.test',assessmentType:'detailed',consent:true};

async function bank(db:PGlite){return (await db.query<QuestionRow>('SELECT * FROM public.question_bank ORDER BY id')).rows;}
async function withPdfImport(){
  const db=await createStudioDatabase();
  const files=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql') && name>=NEW_MIGRATION && name<=IMPORT).sort();
  for(const file of files)await db.exec(await migrationText(file));
  return db;
}

describe('archiving older HR questions after the PDF Business Process and Master Data import',()=>{
  let db:PGlite,before:QuestionRow[],after:QuestionRow[],draft:AssessmentRecord;
  beforeAll(async()=>{
    db=await withPdfImport();
    before=await bank(db);
    draft=createBusinessAssessment(company,{},before.filter(q=>q.active).map(q=>q.content),['hr']);
    await db.query('INSERT INTO public.assessments (id,owner_id,stage,data) VALUES ($1,$2,$3,$4)',
      [draft.id,CLIENT,'draft',JSON.stringify(draft)]);
    await db.exec(await migrationText(ARCHIVE));
    after=await bank(db);
  },90000);
  afterAll(async()=>{await db?.close();});

  it('retires the 90 old HR workbook records and retains the 15 previously retired HR seeds',()=>{
    const old=after.filter(q=>q.content.domain==='hr' && q.content.importBatch!==BATCH);
    expect(old).toHaveLength(105);
    expect(old.filter(q=>q.content.importBatch==='tsg-hr-business-process-20261020')).toHaveLength(90);
    expect(old.every(q=>!q.active)).toBe(true);
    expect(after).toHaveLength(before.length);
    for(const row of old){
      const original=before.find(q=>q.id===row.id)!;
      expect(row.content).toEqual(original.content);expect(row.position).toBe(original.position);
      if(!original.active)expect(row).toEqual(original);
    }
  });

  it('preserves every PDF row, including 172 Business Process, 184 Master Data, and 11 Integration',()=>{
    const pdfBefore=before.filter(q=>q.content.importBatch===BATCH);
    const pdfAfter=after.filter(q=>q.content.importBatch===BATCH);
    expect(pdfBefore).toHaveLength(367);
    expect(pdfAfter).toEqual(pdfBefore);
    for(const [domain,element,count] of [
      ['hr','business-process',172],['hr','master-data',184],['integration','integration',11]
    ] as const){
      const rows=pdfAfter.filter(q=>q.content.domain===domain && q.content.domainElementId===element);
      expect(rows).toHaveLength(count);expect(rows.every(q=>q.active)).toBe(true);
    }
    expect(after.filter(q=>q.content.domain!=='hr')).toEqual(before.filter(q=>q.content.domain!=='hr'));
  });

  it('preserves existing assessment snapshots and stays unchanged on a second run',async()=>{
    const beforeDraft=(await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[draft.id])).rows[0].data;
    expect(beforeDraft.questionSnapshot.some(q=>q.id==='HR-01-01')).toBe(true);
    expect(beforeDraft.questionSnapshot.some(q=>q.id==='HRP-01-01')).toBe(true);
    const rowsBefore=await bank(db);
    await db.exec(await migrationText(ARCHIVE));
    expect(await bank(db)).toEqual(rowsBefore);
    const afterDraft=(await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[draft.id])).rows[0].data;
    expect(afterDraft).toEqual(beforeDraft);
  });

  it('cannot retire older questions before the PDF source is completely imported',async()=>{
    const old=await createStudioDatabase();
    try{
      await expect(old.exec(await migrationText(ARCHIVE))).rejects.toThrow(/import is incomplete/);
      await old.exec('ROLLBACK');
      expect((await old.query<{active:boolean}>("SELECT active FROM public.question_bank WHERE id='HR-01-01'")).rows[0].active).toBe(true);
    }finally{await old.close();}
  },90000);

  it('refuses to strand a surviving question that depends on a legacy HR question',async()=>{
    const dependent=await withPdfImport();
    try{
      await dependent.exec(`UPDATE public.question_bank SET content=jsonb_set(content,'{conditionalRules}',
        '[{"questionId":"HR-01-01","operator":"equals","value":"Established"}]'::jsonb)
        WHERE id='LEG-01';`);
      await expect(dependent.exec(await migrationText(ARCHIVE))).rejects.toThrow(/depends on an older HR question/);
      await dependent.exec('ROLLBACK');
      expect((await dependent.query<{active:boolean}>("SELECT active FROM public.question_bank WHERE id='HR-01-01'")).rows[0].active).toBe(true);
    }finally{await dependent.close();}
  },90000);
});
