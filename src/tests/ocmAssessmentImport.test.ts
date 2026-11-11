import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import source from '../../data/ocm_assessment_source.json';
import {createAssessment,validateQuestionBank} from '../services/assessmentService';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo} from '../types/assessment';
import {CLIENT,NEW_MIGRATION,createStudioDatabase,migrationText} from './helpers/studioDatabase';

const FILE='20261104000000_import_ocm_assessment.sql';
const BATCH=source.importBatch;
type Row={id:string;position:number;active:boolean;content:AssessmentQuestion & {
  importBatch?:string;sourceRecordId?:string;sourceCriticality?:number;
  sourceControlDimension?:string;sourceSheet?:string;
}};
const company:CompanyInfo={organizationName:'OCM Test Company',industry:'Consulting',contactPerson:'Test User',
  contactEmail:'ocm@example.test',assessmentType:'detailed',consent:true};
async function questionRows(db:PGlite){
  return (await db.query<Row>('SELECT id,position,active,content FROM public.question_bank ORDER BY id')).rows;
}
async function beforeImport(){
  const db=await createStudioDatabase();
  const migrations=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql')&&name>=NEW_MIGRATION&&name<FILE).sort();
  for(const name of migrations)await db.exec(await migrationText(name));
  return db;
}

describe('SAP Organizational Change Management domain (workbook Process + Data sheets)',()=>{
  let db:PGlite,previous:Row[],published:Row[],frozen:AssessmentRecord;
  beforeAll(async()=>{
    db=await beforeImport();
    previous=await questionRows(db);
    frozen=createAssessment(company,'detailed',{},previous.filter(q=>q.active).map(q=>q.content),['hr']);
    await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',
      [frozen.id,CLIENT,'draft',JSON.stringify(frozen)]);
    await db.exec(await migrationText(FILE));
    published=await questionRows(db);
  },120000);
  afterAll(async()=>{await db?.close();});

  it('adds a standalone OCM domain, 126 Process and 75 Data questions with unchanged wording',async()=>{
    const domains=(await db.query<{label:string;active:boolean}>("SELECT label,active FROM public.assessment_domains WHERE id='ocm'")).rows;
    expect(domains).toEqual([{label:'Organizational Change Management',active:true}]);
    const imported=published.filter(q=>q.content.importBatch===BATCH);
    expect(imported).toHaveLength(201);
    const byId=new Map(imported.map(q=>[q.id,q]));
    expect(new Set(source.questions.map(q=>q.id)).size).toBe(201);
    for(const item of source.questions){
      const row=byId.get(item.id);
      expect(row).toBeDefined();
      expect(row?.content).toMatchObject({id:item.id,domain:'ocm',question:item.question,
        domainElementId:item.element,processCategoryId:item.categoryId,sourceRecordId:item.id,
        sourceSheet:item.sourceSheet,sourceCriticality:3,responseType:'maturity',weight:3,
        required:true,detailedAssessment:true,classificationNeedsReview:true});
      expect(row?.active).toBe(true);
      if(item.element==='business-process')expect(row?.content).toMatchObject({
        subprocessId:item.subprocessId,subprocessName:item.detail,
        processCategoryName:item.group,subcategory:item.detail});
      else expect(row?.content).toMatchObject({
        dataObjectId:item.dataObjectId,dataObjectName:item.group,
        sourceControlDimension:item.detail,subcategory:item.detail});
    }
    expect(imported.filter(q=>q.content.domainElementId==='business-process')).toHaveLength(126);
    expect(imported.filter(q=>q.content.domainElementId==='master-data')).toHaveLength(75);
    expect(validateQuestionBank(imported.map(q=>q.content),true)).toEqual([]);
  });

  it('creates distinct 18 process roots, 126 subprocesses and 25 data objects',async()=>{
    const processes=(await db.query<{id:string;parent_id:string|null;type_id:string}>(
      "SELECT id,parent_id,type_id FROM public.process_catalog WHERE id LIKE 'tsg-ocm-%'")).rows;
    expect(processes.filter(p=>p.id.startsWith('tsg-ocm-bp-area-'))).toHaveLength(18);
    expect(processes.filter(p=>p.id.startsWith('tsg-ocm-bp-item-'))).toHaveLength(126);
    expect(processes.find(p=>p.id==='tsg-ocm-md-area')).toBeDefined();
    expect(processes.every(p=>p.type_id==='management')).toBe(true);
    const objects=(await db.query<{id:string;domain_id:string;category_id:string}>(
      "SELECT id,domain_id,category_id FROM public.master_data_objects WHERE id LIKE 'tsg-ocm-%'")).rows;
    expect(objects).toHaveLength(25);
    expect(objects.every(o=>o.domain_id==='ocm'&&o.category_id==='tsg-ocm-md-area')).toBe(true);
  });

  it('leaves all prior question data and saved assessment snapshots untouched',async()=>{
    expect(published).toHaveLength(previous.length+201);
    for(const old of previous)expect(published.find(row=>row.id===old.id)).toEqual(old);
    const saved=(await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[frozen.id])).rows[0].data;
    expect(saved).toEqual(frozen);
  });

  it('keeps the new category usable for both detailed and legacy Quick assessments',()=>{
    const bank=published.filter(q=>q.active).map(q=>q.content);
    const detailed=createAssessment(company,'detailed',{},bank,['ocm']);
    const quick=createAssessment({...company,assessmentType:'quick'},'quick',{},bank,['ocm']);
    expect(detailed.questionSnapshot).toHaveLength(201);
    expect(quick.questionSnapshot).toHaveLength(9);
    expect(new Set(quick.questionSnapshot.map(q=>q.id))).toEqual(new Set(source.quickSampleIds));
    expect(detailed.domainNames?.ocm).toBeUndefined();
  });

  it('is repeatable without overwriting admin-retired questions or imported edits',async()=>{
    await db.exec(await migrationText(FILE));
    expect(await questionRows(db)).toEqual(published);
    await db.exec("UPDATE public.question_bank SET active=false WHERE id='OCM-P001'");
    await db.exec(await migrationText(FILE));
    const updated=(await questionRows(db)).find(q=>q.id==='OCM-P001');
    expect(updated?.active).toBe(false);
    expect((await db.query("SELECT count(*)::int n FROM public.question_bank WHERE content->>'domain'='ocm'")).rows).toEqual([{n:201}]);
  });

  it('fails atomically on an unrelated question ID collision',async()=>{
    const testDb=await beforeImport();
    try{
      await testDb.exec(`INSERT INTO public.question_bank(id,position,active,content)
       VALUES('OCM-P001',99999,true,
        '{"id":"OCM-P001","domain":"hr","domainElementId":"business-process","domainElementName":"Business Process","processTypeId":"support","processCategoryId":"human-resources","question":"Not an OCM question","responseType":"maturity","weight":1,"quickAssessment":true,"detailedAssessment":true}'::jsonb)`);
      await expect(testDb.exec(await migrationText(FILE))).rejects.toThrow(/OCM question ID collides/);
      await testDb.exec('ROLLBACK');
      expect((await testDb.query("SELECT count(*)::int n FROM public.assessment_domains WHERE id='ocm'")).rows[0]).toEqual({n:0});
    }finally{await testDb.close();}
  },120000);

  it('refuses to repurpose a conflicting existing domain ID',async()=>{
    const testDb=await beforeImport();
    try{
      await testDb.exec("INSERT INTO public.assessment_domains(id,label,position) VALUES('ocm','Unrelated Custom Domain',88)");
      await expect(testDb.exec(await migrationText(FILE))).rejects.toThrow(/Existing OCM assessment domain conflicts/);
      await testDb.exec('ROLLBACK');
      expect((await testDb.query("SELECT count(*)::int n FROM public.question_bank WHERE content->>'domain'='ocm'")).rows[0]).toEqual({n:0});
    }finally{await testDb.close();}
  },120000);
});
