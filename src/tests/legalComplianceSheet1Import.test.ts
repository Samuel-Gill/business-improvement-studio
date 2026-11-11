import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {readdir} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import source from '../../data/legal_compliance_sheet1_source.json';
import {createAssessment,validateQuestionBank} from '../services/assessmentService';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo} from '../types/assessment';
import {CLIENT,NEW_MIGRATION,createStudioDatabase,migrationText} from './helpers/studioDatabase';

const IMPORT='20261103000000_import_legal_compliance_sheet1.sql';
const BATCH=source.importBatch;
type Row={id:string;active:boolean;position:number;content:AssessmentQuestion & {importBatch?:string;sourceRecordId?:string}};
const company:CompanyInfo={organizationName:'Compliance Test',industry:'Services',contactPerson:'Client User',
  contactEmail:'client@example.test',assessmentType:'detailed',consent:true};
async function bank(db:PGlite){return (await db.query<Row>('SELECT id,active,position,content FROM public.question_bank ORDER BY id')).rows;}
async function beforeLegalImport(){
  const db=await createStudioDatabase();
  const migrations=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql') && name>=NEW_MIGRATION && name<IMPORT).sort();
  for(const file of migrations)await db.exec(await migrationText(file));
  return db;
}

// This suite also runs with the previously delivered security migrations when installed:
// company data is valid, and draft snapshots are frozen before the question-bank change.
describe('Legal & Compliance Sheet1 question-bank replacement',()=>{
  let db:PGlite,original:Row[],current:Row[],savedDraft:AssessmentRecord;
  beforeAll(async()=>{
    db=await beforeLegalImport();original=await bank(db);
    savedDraft=createAssessment(company,'detailed',{},original.filter(q=>q.active).map(q=>q.content),['legal']);
    await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',
      [savedDraft.id,CLIENT,'draft',JSON.stringify(savedDraft)]);
    await db.exec(await migrationText(IMPORT));
    current=await bank(db);
  },120000);
  afterAll(async()=>{await db?.close();});

  it('imports 60 Business Process and 48 Master Data questions exactly as Sheet1 specifies',()=>{
    expect(source.items).toHaveLength(108);
    const published=current.filter(q=>q.content.importBatch===BATCH);
    expect(published).toHaveLength(108);
    const byId=new Map(published.map(row=>[row.id,row]));
    for(const item of source.items){
      const row=byId.get(item.id)!;
      expect(row).toBeDefined();
      expect(row.active).toBe(true);
      expect(row.content).toMatchObject({id:item.id,question:item.question,domain:'legal',
        domainElementId:item.element,sourceRecordId:item.sourceId,sourceDomainLabel:item.sourceDomain,
        processCategoryId:item.categoryId,responseType:'maturity',required:true,
        detailedAssessment:true,scoringRule:'standard',classificationNeedsReview:true});
      if(item.element==='master-data'){
        expect(row.content).toMatchObject({dataObjectId:item.objectId,dataObjectName:item.group});
        expect(row.content).not.toHaveProperty('subprocessId');
      }else expect(row.content).not.toHaveProperty('dataObjectId');
    }
    expect(published.filter(q=>q.content.domainElementId==='business-process')).toHaveLength(60);
    expect(published.filter(q=>q.content.domainElementId==='master-data')).toHaveLength(48);
    expect(new Set(published.filter(q=>q.content.domainElementId==='business-process')
      .map(q=>q.content.processCategoryId)).size).toBe(30);
    expect(new Set(published.filter(q=>q.content.domainElementId==='master-data')
      .map(q=>q.content.dataObjectId)).size).toBe(24);
    expect(validateQuestionBank(published.map(q=>q.content),true)).toEqual([]);
  });

  it('retires old legal questions only, retaining all other bank rows unchanged',()=>{
    expect(current).toHaveLength(original.length+108);
    expect(original.filter(q=>q.content.domain==='legal')).toHaveLength(15);
    for(const old of original){
      const revised=current.find(q=>q.id===old.id)!;
      if(old.content.domain==='legal'){
        expect(revised.active).toBe(false);
        expect(revised.content).toEqual(old.content);
        expect(revised.position).toBe(old.position);
      }else expect(revised).toEqual(old);
    }
    expect(current.filter(q=>q.active&&q.content.domain==='legal')).toHaveLength(108);
  });

  it('keeps 31 catalog groups and 24 distinct master objects, without changing other domains',async()=>{
    const categories=(await db.query<{id:string;parent_id:string|null;name:string;type_id:string}>(
      "SELECT id,parent_id,name,type_id FROM public.process_catalog WHERE id LIKE 'tsg-legal-%' ORDER BY id")).rows;
    const objects=(await db.query<{id:string;name:string;domain_id:string;category_id:string}>(
      "SELECT id,name,domain_id,category_id FROM public.master_data_objects WHERE id LIKE 'tsg-legal-%' ORDER BY id")).rows;
    expect(categories).toHaveLength(31);
    expect(categories.every(c=>c.parent_id===null&&c.type_id==='management')).toBe(true);
    expect(objects).toHaveLength(24);
    expect(objects.every(o=>o.domain_id==='legal'&&o.category_id==='tsg-legal-md-area')).toBe(true);
  });

  it('preserves the existing frozen assessment and keeps Quick mode nonempty',async()=>{
    const saved=(await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[savedDraft.id])).rows[0].data;
    expect(saved).toEqual(savedDraft);
    expect(saved.questionSnapshot.some(q=>q.id==='LEG-01')).toBe(true);
    const currentQuestions=current.filter(q=>q.active).map(q=>q.content);
    const detailed=createAssessment(company,'detailed',{},currentQuestions,['legal']);
    const quick=createAssessment({...company,assessmentType:'quick'},'quick',{},currentQuestions,['legal']);
    expect(detailed.questionSnapshot).toHaveLength(108);
    expect(quick.questionSnapshot).toHaveLength(5);
    expect(quick.questionSnapshot.every(q=>q.id.startsWith('LCP-'))).toBe(true);
    expect(detailed.questionSnapshot.some(q=>q.id.startsWith('LEG-'))).toBe(false);
  });

  it('is idempotent, and preserves administrator retirement of a new question',async()=>{
    await db.exec(await migrationText(IMPORT));
    expect(await bank(db)).toEqual(current);
    await db.exec("UPDATE public.question_bank SET active=false WHERE id='LCP-P001'");
    await db.exec(await migrationText(IMPORT));
    expect((await bank(db)).find(q=>q.id==='LCP-P001')?.active).toBe(false);
  });

  it('fails closed if one source ID collides with an unrelated question',async()=>{
    const isolated=await beforeLegalImport();
    try{
      await isolated.exec(`INSERT INTO public.question_bank(id,position,active,content)
        VALUES('LCP-P001',99999,true,
        '{"id":"LCP-P001","domain":"legal","domainElementId":"business-process",
        "processTypeId":"management","processCategoryId":"compliance-auditing",
        "question":"Unrelated existing custom question","quickAssessment":true,"detailedAssessment":true}'::jsonb)`);
      await expect(isolated.exec(await migrationText(IMPORT))).rejects.toThrow(/ID collision/);
      await isolated.exec('ROLLBACK');
      expect((await bank(isolated)).filter(q=>q.content.domain==='legal'&&q.active)).toHaveLength(16);
    }finally{await isolated.close();}
  },120000);

  it('refuses to archive a legal question referenced by another active domain',async()=>{
    const isolated=await beforeLegalImport();
    try{
      await isolated.exec(`UPDATE public.question_bank SET content=jsonb_set(content,
        '{conditionalRules}','[{"questionId":"LEG-01","operator":"equals","value":"Established"}]'::jsonb)
        WHERE id='HRP-01-01'`);
      await expect(isolated.exec(await migrationText(IMPORT))).rejects.toThrow(/depends on an old Legal question/);
      await isolated.exec('ROLLBACK');
      expect((await bank(isolated)).find(q=>q.id==='LEG-01')?.active).toBe(true);
      expect((await bank(isolated)).some(q=>q.id==='LCP-P001')).toBe(false);
    }finally{await isolated.close();}
  },120000);
});
