import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import type {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import source from '../../scripts/data/tsg_hr_content_20261021_questions.json';
import {createAssessment,createBusinessAssessment,validateQuestionBank} from '../services/assessmentService';
import {analyzeAssessment} from '../services/scoringService';
import {getRecommendations} from '../services/recommendationService';
import {makePdf} from '../services/pdfService';
import {buildMaturityInsights,UNCLASSIFIED} from '../services/maturityAnalytics';
import {filterQuestionBank,getQuestionBankFilterOptions} from '../services/questionBankFilters';
import {DEFAULT_MATURITY_FILTERS} from '../types/maturity';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo,MasterDataObjectOption,ProcessOption} from '../types/assessment';
import {ADMIN,CLIENT,OTHER,NEW_MIGRATION,asOwner,asUser,createStudioDatabase,migrationText} from './helpers/studioDatabase';

const HR_MIGRATION='20261028000000_hr_content_questions.sql';
const company:CompanyInfo={organizationName:'Historical Organization',industry:'Services',contactPerson:'Client One',contactEmail:'one@example.test',assessmentType:'detailed',consent:true};
type BankRow={id:string;content:AssessmentQuestion;position:number;active:boolean;updated_at:string};
let db:PGlite,legacy:AssessmentRecord,savedDraft:AssessmentRecord,submitted:AssessmentRecord;
let before:Awaited<ReturnType<typeof snapshot>>,imported:BankRow[],allQuestions:BankRow[];
let oldScore:ReturnType<typeof analyzeAssessment>,oldRecommendations:ReturnType<typeof getRecommendations>;
let verificationBefore:unknown[],verificationAfter:Awaited<ReturnType<PGlite['exec']>>;
async function bank(database:PGlite){return (await database.query<BankRow>('SELECT * FROM public.question_bank ORDER BY id')).rows;}
async function snapshot(database:PGlite){
  const tables=(await database.query<{schema:string;name:string}>(`SELECT schemaname AS schema,tablename AS name FROM pg_tables
    WHERE schemaname='public' OR (schemaname='auth' AND tablename='users') OR schemaname='storage' ORDER BY 1,2`)).rows;
  const rows:Record<string,unknown[]>={};
  for(const t of tables)rows[`${t.schema}.${t.name}`]=(await database.query(`SELECT to_jsonb(t) AS row FROM "${t.schema}"."${t.name}" t ORDER BY to_jsonb(t)::text`)).rows;
  const policies=(await database.query("SELECT * FROM pg_policies WHERE schemaname IN ('public','storage') ORDER BY schemaname,tablename,policyname")).rows;
  return {rows,policies};
}
async function latestBaseline(){
  const database=await createStudioDatabase();
  const files=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url))).filter(name=>name.endsWith('.sql')&&name>=NEW_MIGRATION&&name<HR_MIGRATION).sort();
  for(const file of files)await database.exec(await migrationText(file));
  return database;
}
async function store(record:AssessmentRecord){
  await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',[record.id,CLIENT,record.stage,JSON.stringify(record)]);
}
beforeAll(async()=>{
  db=await createStudioDatabase();
  // Create Quick before the existing Detailed-only rule, as a real upgrade would.
  legacy=createAssessment({...company,assessmentType:'quick'},'quick',{},(await bank(db)).filter(q=>q.active).map(q=>q.content),['hr']);
  legacy.answers[legacy.questionSnapshot[0].id]={value:'Established',updatedAt:legacy.updatedAt};
  await store(legacy);
  const files=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url))).filter(name=>name.endsWith('.sql')&&name>=NEW_MIGRATION&&name<HR_MIGRATION).sort();
  for(const file of files)await db.exec(await migrationText(file));
  // Preserve published consultant edits and an intentional retirement, too.
  await db.exec(`UPDATE public.question_bank SET content=jsonb_set(content,'{question}','"Consultant-approved historical HR wording?"') WHERE id='HR-01-01';
    UPDATE public.question_bank SET active=false WHERE id='HR-01-03';`);
  const published=(await bank(db)).filter(q=>q.active).map(q=>q.content);
  savedDraft=createBusinessAssessment(company,{},published,['hr']);
  savedDraft.answers[savedDraft.questionSnapshot[0].id]={value:'Established',updatedAt:savedDraft.updatedAt};
  await store(savedDraft);
  submitted=createBusinessAssessment(company,{},published,['hr']);
  submitted.stage='submitted';submitted.submittedAt=submitted.updatedAt;
  submitted.answers=Object.fromEntries(submitted.questionSnapshot.map((q,i)=>[q.id,{value:i%2?'Established':'Informal',updatedAt:submitted.updatedAt,evidence:'documented' as const}]));
  await store(submitted);
  oldScore=analyzeAssessment(submitted);oldRecommendations=getRecommendations(submitted);
  await db.query("INSERT INTO public.reports(assessment_id,owner_id,storage_path) VALUES($1,$2,'historical-report.pdf')",[submitted.id,CLIENT]);
  await db.exec("INSERT INTO storage.objects(bucket_id,name) VALUES('assessment-reports','historical-report.pdf')");
  await db.query("INSERT INTO public.report_deliveries(assessment_id,owner_id,status,provider_id) VALUES($1,$2,'sent','prior-delivery')",[submitted.id,CLIENT]);
  await asUser(db,ADMIN);
  await db.query('SELECT public.set_assessment_review_status($1,true)',[submitted.id]);
  await db.query("INSERT INTO public.client_assessment_scopes(owner_id,domain_ids) VALUES($1,ARRAY['hr']),($2,ARRAY['finance'])",[CLIENT,OTHER]);
  await db.query(`SELECT public.import_initial_consultation($1::uuid,$2::uuid,'TSG01','Older consultation','2026-10-20'::date,
    'prior.xlsx','Consultation',1,'{"question_text":0,"original_answer":1}'::jsonb,$3::jsonb)`,[crypto.randomUUID(),CLIENT,JSON.stringify([
    {source_row:2,question_ref:'OLD-1',question_text:'Historical consultation question?',original_answer:'Preserve this answer',topic:'HR',imported_notes:'Original note'}])]);
  await asOwner(db);
  before=await snapshot(db);
  const verificationSql=await readFile(new URL('../../supabase/verification/verify_hr_content_questions.sql',import.meta.url),'utf8');
  verificationBefore=(await db.exec(verificationSql))[2].rows;
  await db.exec(await migrationText(HR_MIGRATION));
  verificationAfter=await db.exec(verificationSql);
  allQuestions=await bank(db);imported=allQuestions.filter(q=>q.content.importBatch===source.importBatch);
},90000);
afterAll(async()=>{await db?.close();});

describe('additive HR content migration on the exact latest migration chain',()=>{
  it('preserves every older database row and policy, including retired questions, drafts, reports and consultation data',async()=>{
    await asOwner(db);const after=await snapshot(db);
    for(const [table,rows] of Object.entries(before.rows)){
      if(['public.question_bank','public.process_catalog','public.master_data_objects'].includes(table)){
        for(const row of rows)expect(after.rows[table]).toContainEqual(row);
      }else expect(after.rows[table],table).toEqual(rows);
    }
    expect(after.policies).toEqual(before.policies);
    expect(allQuestions).toHaveLength(before.rows['public.question_bank'].length+367);
    expect(before.rows['public.question_bank']).toHaveLength(775);
    expect(imported).toHaveLength(367);
    expect(allQuestions.length).toBeGreaterThan(1000);
  });
  it('publishes all original IDs and exact normalized source wording in appended source order',()=>{
    const byId=new Map(imported.map(q=>[q.id,q]));
    const oldMax=Math.max(...before.rows['public.question_bank'].map(row=>(row as {row:BankRow}).row.position));
    for(const item of source.items){
      const row=byId.get(item.id)!;
      expect(row.active).toBe(true);expect(row.position).toBe(oldMax+item.ordinal);
      expect(row.content).toMatchObject({id:item.id,question:item.question,domain:item.domain,
        domainElementId:item.element,processTypeId:'support',processCategoryId:item.categoryId,processCategoryName:item.categoryName,
        sourceRecordId:item.id,sourceWorkbook:'HR Content.eml',sourceQuestionOrigin:'verbatim from email (whitespace normalized)',
        responseType:'maturity',weight:1,required:true,quickAssessment:false,detailedAssessment:true,
        allowComments:true,notApplicableAllowed:true,scoringRule:'standard',classificationNeedsReview:true});
      expect(row.content).not.toHaveProperty('transformationElementId');
      expect(row.content).not.toHaveProperty('sourceTargetRating');
      if(item.kind==='master-data'){
        expect(row.content).toMatchObject({dataObjectId:item.detailId,dataObjectName:item.detailName});
        expect(row.content).not.toHaveProperty('subprocessId');
      }else expect(row.content).toMatchObject({subprocessId:item.detailId,subprocessName:item.detailName});
      if(item.element==='integration')expect(row.content.description).toBe(item.subprocess);
    }
    for(const id of source.source.missingBusinessProcessIds)expect(byId.has(id)).toBe(false);
    expect(validateQuestionBank(allQuestions.filter(q=>q.active).map(q=>q.content),true)).toEqual([]);
  });
  it('executes the delivered read-only verification queries and preserves every historical fingerprint',()=>{
    expect(verificationAfter[2].rows).toEqual(verificationBefore);
    expect(verificationAfter[3].rows).toEqual([{total_imported:367,active_imported:367,source_ids:367,popit_assigned:0,target_ratings_assigned:0}]);
    expect(verificationAfter[4].rows).toEqual([
      {domain:'hr',element:'business-process',questions:172,categories:35},
      {domain:'hr',element:'master-data',questions:184,categories:20},
      {domain:'integration',element:'integration',questions:11,categories:1}
    ]);
    expect(verificationAfter[5].rows).toHaveLength(0);
    expect(verificationAfter[6].rows).toEqual([{objects:92,areas:20}]);
    expect(verificationAfter[7].rows).toHaveLength(0);
    expect(verificationAfter[8].rows).toHaveLength(6);
  });
  it('creates 35 processes / 172 subprocesses, 20 master-data areas / 92 objects and 11 integration targets',async()=>{
    await asOwner(db);
    const processes=(await db.query<ProcessOption>('SELECT * FROM public.process_catalog')).rows;
    const objects=(await db.query<MasterDataObjectOption>('SELECT * FROM public.master_data_objects')).rows;
    expect(processes.filter(p=>p.id.startsWith('tsg-hr-bp-area-'))).toHaveLength(35);
    expect(processes.filter(p=>p.id.startsWith('tsg-hr-bp-activity-'))).toHaveLength(172);
    expect(processes.filter(p=>p.id.startsWith('tsg-hr-md-area-'))).toHaveLength(20);
    expect(processes.filter(p=>p.id.startsWith('tsg-int-hr-target-'))).toHaveLength(11);
    expect(objects.filter(o=>o.id.startsWith('tsg-hr-md-object-'))).toHaveLength(92);
    for(const item of source.items){
      if(item.kind==='master-data')expect(objects).toContainEqual(expect.objectContaining({id:item.detailId,domain_id:'hr',category_id:item.categoryId,name:item.subprocess}));
      else expect(processes).toContainEqual(expect.objectContaining({id:item.detailId,type_id:'support',parent_id:item.categoryId,name:item.detailName}));
    }
    // Both catalogs fit the existing API cap on this baseline; the bank itself uses pagination.
    expect(processes.length).toBeLessThan(1000);expect(objects.length).toBeLessThan(1000);
    const rows=imported.map(q=>({...q}));
    const filters={search:'',domain:'hr',domainElement:'master-data',category:'',dataObject:'',popit:'',status:'all' as const};
    const options=getQuestionBankFilterOptions(rows,filters,[],processes,objects);
    expect(options.categories).toHaveLength(20);expect(options.dataObjects).toHaveLength(92);
    expect(filterQuestionBank(rows,{...filters,dataObject:'tsg-hr-md-object-001'},[],processes)).toHaveLength(2);
    expect(filterQuestionBank(rows,{...filters,domain:'integration',domainElement:'integration'},[],processes)).toHaveLength(11);
  });
  it('retains historical scores, recommendations and frozen questionnaire labels',async()=>{
    await asOwner(db);
    const saved=(await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[submitted.id])).rows[0].data;
    expect(saved.questionSnapshot).toEqual(submitted.questionSnapshot);
    expect(analyzeAssessment(saved)).toEqual(oldScore);expect(getRecommendations(saved)).toEqual(oldRecommendations);
    expect(saved.questionSnapshot.every(q=>q.importBatch!==source.importBatch)).toBe(true);
  });
  it('keeps old Quick and Detailed drafts editable/submittable and released historical reports readable only by their owner/admin',async()=>{
    await asUser(db,CLIENT);
    for(const record of [legacy,savedDraft]){
      const edited={...record,stage:'submitted',submittedAt:new Date().toISOString()};
      await db.query("UPDATE public.assessments SET stage='submitted',data=$2 WHERE id=$1",[record.id,JSON.stringify(edited)]);
      const persisted=(await db.query<{data:AssessmentRecord}>('SELECT data FROM public.assessments WHERE id=$1',[record.id])).rows[0].data;
      expect(persisted.type).toBe(record.type);expect(persisted.questionSnapshot).toEqual(record.questionSnapshot);
    }
    expect((await db.query('SELECT assessment_id FROM public.reports WHERE assessment_id=$1',[submitted.id])).rows).toHaveLength(1);
    expect((await db.query("SELECT name FROM storage.objects WHERE name='historical-report.pdf'")).rows).toHaveLength(1);
    await asUser(db,OTHER);
    expect((await db.query('SELECT id FROM public.assessments WHERE id=$1',[submitted.id])).rows).toHaveLength(0);
    expect((await db.query('SELECT assessment_id FROM public.reports WHERE assessment_id=$1',[submitted.id])).rows).toHaveLength(0);
    await asOwner(db);
  });
  it('respects HR versus Integration assignments and accepts the full current client snapshot',async()=>{
    await asUser(db,CLIENT);
    const hr=(await db.query<BankRow>('SELECT * FROM public.question_bank ORDER BY position,id')).rows;
    expect(hr.filter(q=>q.content.importBatch===source.importBatch)).toHaveLength(356);
    expect(hr.every(q=>q.content.domain==='hr')).toBe(true);
    const record=createBusinessAssessment(company,{},hr.map(q=>q.content),['hr']);
    await db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[record.id,CLIENT,JSON.stringify(record)]);
    const partial={...record,id:crypto.randomUUID(),questionSnapshot:record.questionSnapshot.slice(1)};
    await expect(db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[partial.id,CLIENT,JSON.stringify(partial)])).rejects.toThrow(/missing applicable questions/);
    await asUser(db,ADMIN);await db.query("UPDATE public.client_assessment_scopes SET domain_ids=ARRAY['integration'] WHERE owner_id=$1",[CLIENT]);
    await asUser(db,CLIENT);
    const integration=(await db.query<BankRow>('SELECT * FROM public.question_bank')).rows;
    expect(integration.filter(q=>q.content.importBatch===source.importBatch)).toHaveLength(11);
    expect(integration.every(q=>q.content.domain==='integration')).toBe(true);
    // An old HR record remains readable after the current assignment changes.
    expect((await db.query('SELECT id FROM public.assessments WHERE id=$1',[submitted.id])).rows).toHaveLength(1);
    await asUser(db,ADMIN);await db.query("UPDATE public.client_assessment_scopes SET domain_ids=ARRAY['hr'] WHERE owner_id=$1",[CLIENT]);
    await asOwner(db);
  });
  it('keeps bank/catalog writes protected and validates mismatched HR data objects',async()=>{
    const q=imported.find(row=>row.id==='HRM-001-A')!.content;
    await asUser(db,CLIENT);
    expect((await db.query('SELECT * FROM public.master_data_objects')).rows).toHaveLength(0);
    await expect(db.query('INSERT INTO public.question_bank(id,content,position) VALUES($1,$2,99999)',
      ['FORGED-HR',JSON.stringify({...q,id:'FORGED-HR'})])).rejects.toThrow(/row-level security/);
    await asUser(db,'','anon');await expect(db.query('SELECT * FROM public.question_bank')).rejects.toThrow(/permission denied/);
    await asUser(db,ADMIN);
    await expect(db.query('INSERT INTO public.question_bank(id,content,position) VALUES($1,$2,99999)',
      ['BAD-OBJECT',JSON.stringify({...q,id:'BAD-OBJECT',dataObjectId:'tsg-hr-md-object-002'})])).rejects.toThrow(/Data Object must match/);
    await asOwner(db);
  });
  it('accepts a complete default-scope client assessment containing more than 1,000 published questions',async()=>{
    await asOwner(db);await db.query('DELETE FROM public.client_assessment_scopes WHERE owner_id=$1',[OTHER]);
    try{
      await asUser(db,OTHER);
      const published=(await db.query<BankRow>('SELECT * FROM public.question_bank ORDER BY position,id')).rows;
      const domains=(await db.query<{id:string}>('SELECT id FROM public.assessment_domains WHERE active ORDER BY position,id')).rows.map(d=>d.id);
      expect(published.length).toBeGreaterThan(1000);
      const record=createBusinessAssessment(company,{},published.map(q=>q.content),domains);
      expect(record.questionSnapshot).toHaveLength(published.length);
      await db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[record.id,OTHER,JSON.stringify(record)]);
      expect((await db.query('SELECT id FROM public.assessments WHERE id=$1',[record.id])).rows).toHaveLength(1);
    }finally{
      await asUser(db,ADMIN);await db.query("INSERT INTO public.client_assessment_scopes(owner_id,domain_ids) VALUES($1,ARRAY['finance'])",[OTHER]);
      await asOwner(db);
    }
  });
  it('scores new questions through the existing maturity engine and exposes data-object and unclassified POPIT insights',()=>{
    const qs=imported.map(row=>row.content);
    const record=createBusinessAssessment(company,{},qs,['hr','integration']);
    record.stage='submitted';record.submittedAt=record.updatedAt;
    record.answers=Object.fromEntries(qs.map(q=>[q.id,{value:'Established',updatedAt:record.updatedAt}]));
    record.answers['HRM-001-B'].value='not_applicable';record.answers['HRI-01'].value='unknown';
    const result=analyzeAssessment(record);
    expect(result.total).toBe(367);expect(result.scoredCount).toBe(365);expect(result.overall).toBe(4);expect(result.completion).toBe(100);
    const entry={id:record.id,ownerId:CLIENT,accountActive:true,record};
    const md=buildMaturityInsights([entry],{...DEFAULT_MATURITY_FILTERS,dataObject:'tsg-hr-md-object-001'});
    expect(md.metric).toMatchObject({score:4,available:2,scored:1,coverage:50});
    const unclassified=buildMaturityInsights([entry],{...DEFAULT_MATURITY_FILTERS,changeElement:UNCLASSIFIED});
    expect(unclassified.metric.available).toBe(367);
  });
  it('generates an administrator PDF from all 367 new questions without changing their frozen snapshot',async()=>{
    const record=createBusinessAssessment(company,{},imported.map(row=>row.content),['hr','integration']);
    const frozen=JSON.stringify(record);
    const pdf=await makePdf(record,'admin');
    expect(pdf.getNumberOfPages()).toBeGreaterThan(2);
    const bytes=new Uint8Array(pdf.output('arraybuffer'));
    expect(new TextDecoder().decode(bytes.slice(0,5))).toBe('%PDF-');
    expect(JSON.stringify(record)).toBe(frozen);
  });
  it('reruns without duplicating rows, overwriting consultant edits or reactivating retired imported questions',async()=>{
    await asOwner(db);
    await db.exec(`UPDATE public.question_bank SET content=jsonb_set(content,'{question}','"Consultant-edited new HR wording?"'),active=false,position=99999 WHERE id='HRP-01-01'`);
    const edited=await snapshot(db);
    await db.exec(await migrationText(HR_MIGRATION));
    expect(await snapshot(db)).toEqual(edited);
    const original=imported.find(q=>q.id==='HRP-01-01')!;
    await db.query('UPDATE public.question_bank SET content=$2,active=$3,position=$4 WHERE id=$1',[original.id,JSON.stringify(original.content),original.active,original.position]);
  });
  it('rolls back foreign question IDs and root/child/data-object catalog collisions without leaving partial imports',async()=>{
    const isolated=await latestBaseline();
    try{
      const cases=[
        {setup:`INSERT INTO public.question_bank(id,content,position) SELECT 'HRP-01-01',jsonb_set(content,'{id}','"HRP-01-01"'),99999 FROM public.question_bank WHERE id='HR-01-01'`,cleanup:"DELETE FROM public.question_bank WHERE id='HRP-01-01'",error:/question ID collision/},
        {setup:"INSERT INTO public.process_catalog(id,type_id,name) VALUES('tsg-hr-bp-area-01','support','Existing custom category')",cleanup:"DELETE FROM public.process_catalog WHERE id='tsg-hr-bp-area-01'",error:/HR category ID conflicts/},
        {setup:"INSERT INTO public.process_catalog(id,type_id,parent_id,name) VALUES('tsg-hr-bp-activity-01-01','support','human-resources','Existing custom activity')",cleanup:"DELETE FROM public.process_catalog WHERE id='tsg-hr-bp-activity-01-01'",error:/HR subprocess or Integration target ID conflicts/},
        {setup:"INSERT INTO public.master_data_objects(id,domain_id,category_id,name) VALUES('tsg-hr-md-object-001','hr','human-resources','Existing custom object')",cleanup:"DELETE FROM public.master_data_objects WHERE id='tsg-hr-md-object-001'",error:/HR Data Object ID conflicts/}
      ];
      for(const c of cases){
        await isolated.exec(c.setup);const unchanged=await snapshot(isolated);
        await expect(isolated.exec(await migrationText(HR_MIGRATION))).rejects.toThrow(c.error);
        await isolated.exec('ROLLBACK');
        expect(await snapshot(isolated)).toEqual(unchanged);
        await isolated.exec(c.cleanup);
      }
      await isolated.exec(await migrationText(HR_MIGRATION));
      expect((await bank(isolated)).filter(q=>q.content.importBatch===source.importBatch)).toHaveLength(367);
    }finally{await isolated.close();}
  },90000);
});
