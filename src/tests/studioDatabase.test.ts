import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import type {PGlite} from '@electric-sql/pglite';
import {ADMIN,CLIENT,OTHER,asOwner,asUser,createStudioDatabase,migrationText} from './helpers/studioDatabase';
let db:PGlite;let legacyId:string;
const rows=[{source_row:2,question_ref:'Q1',question_text:'First question\nSecond line',original_answer:'Original answer\nUnchanged',topic:'Operations',imported_notes:'Imported notes'},
  {source_row:3,question_ref:'Q2',question_text:'Second question',original_answer:'',topic:'',imported_notes:''}];
async function doImport(items=rows,date='2026-10-20',client=CLIENT,username='TSG01',id=crypto.randomUUID()){
  const result=await db.query<{id:string}>(`SELECT public.import_initial_consultation($1::uuid,$2::uuid,$3,$4,$5::date,$6,$7,$8,$9::jsonb,$10::jsonb) AS id`,
    [id,client,username,'Initial Consultation',date,'consultation.xlsx','Consultation',1,JSON.stringify({question_ref:0,question_text:1,original_answer:2,topic:3,imported_notes:4}),JSON.stringify(items)]);
  return result.rows[0].id;
}
async function firstItem(id:string){return (await db.query<{id:string;revision:number}>('SELECT id,revision FROM public.initial_consultation_items WHERE consultation_id=$1 ORDER BY position LIMIT 1',[id])).rows[0];}
async function newAssessment(type='detailed',owner=CLIENT){
  const bank=await db.query<{content:unknown}>(`SELECT content FROM public.question_bank WHERE active AND content->>'domain'='hr' AND content->>'detailedAssessment'='true' ORDER BY position`);
  const id=crypto.randomUUID();return {id,owner,type,data:{id,type,stage:'draft',company:{organizationName:'Example Organization',industry:'Services',assessmentType:type},answers:{},selectedDomains:['hr'],questionSnapshot:bank.rows.map(row=>row.content),questionBankVersion:'test',createdAt:'2026-10-20T00:00:00Z',updatedAt:'2026-10-20T00:00:00Z'}};
}
beforeAll(async()=>{
  db=await createStudioDatabase();
  const legacy=await newAssessment('quick');legacyId=legacy.id;
  legacy.data.questionSnapshot=legacy.data.questionSnapshot.filter(question=>(question as {quickAssessment:boolean}).quickAssessment);
  await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,\'draft\',$3)',[legacy.id,CLIENT,JSON.stringify(legacy.data)]);
  await db.exec(await migrationText());
},60000);
afterAll(async()=>{await db?.close();});

describe('incremental PostgreSQL migration and administrator authorization',()=>{
  it('preserves the HR import and retired question records and can be rerun',async()=>{
    await asOwner(db);
    const before=await db.query<{id:string;content:unknown;active:boolean}>('SELECT id,content,active FROM public.question_bank ORDER BY id');
    await db.exec(await migrationText());
    expect((await db.query('SELECT id,content,active FROM public.question_bank ORDER BY id')).rows).toEqual(before.rows);
    expect(before.rows.filter(row=>(row.content as {importBatch?:string}).importBatch==='tsg-hr-business-process-20261020')).toHaveLength(90);
    expect(before.rows.some(row=>row.active===false)).toBe(true);
  });
  it('resolves a username to its real user ID for active administrators',async()=>{
    await asUser(db,ADMIN);
    const found=await db.query<{id:string}>('SELECT * FROM public.find_consultation_clients($1)',['tsg01']);
    expect(found.rows[0].id).toBe(CLIENT);
  });
  it('imports complete text in order atomically and survives a fresh read',async()=>{
    await asUser(db,ADMIN);const id=await doImport();
    const result=await db.query('SELECT question_text,original_answer,position FROM public.initial_consultation_items WHERE consultation_id=$1 ORDER BY position',[id]);
    expect(result.rows).toEqual(rows.map((row,index)=>({question_text:row.question_text,original_answer:row.original_answer,position:index+1})));
    const parent=(await db.query<{client_user_id:string;item_count:number;answered_count:number}>('SELECT * FROM public.initial_consultations WHERE id=$1',[id])).rows[0];
    expect(parent).toMatchObject({client_user_id:CLIENT,item_count:2,answered_count:1});
  });
  it('makes duplicate retries idempotent and allows later consultations',async()=>{
    await asUser(db,ADMIN);const first=await doImport();expect(await doImport()).toBe(first);expect(await doImport(rows,'2026-10-21')).not.toBe(first);
  });
  it('keeps a consultation attached to the UUID when a client username changes',async()=>{
    await asUser(db,ADMIN);const id=await doImport();
    await asOwner(db);await db.query("UPDATE public.profiles SET username='TSG_RENAMED' WHERE id=$1",[CLIENT]);
    await asUser(db,ADMIN);expect((await db.query('SELECT client_user_id,original_username FROM public.initial_consultations WHERE id=$1',[id])).rows[0]).toEqual({client_user_id:CLIENT,original_username:'TSG01'});
    await asOwner(db);await db.query("UPDATE public.profiles SET username='TSG01' WHERE id=$1",[CLIENT]);
  });
  it('rejects mismatched or unknown client IDs and usernames at the database boundary',async()=>{
    await asUser(db,ADMIN);
    await expect(doImport(rows,'2026-10-22',OTHER,'TSG01')).rejects.toThrow(/username/);
    await expect(doImport(rows,'2026-10-22',crypto.randomUUID(),'NOUSER')).rejects.toThrow(/username/);
  });
  it('rejects malformed rows, duplicate references, excessive rows and invalid mappings without partial imports',async()=>{
    await asUser(db,ADMIN);
    const before=(await db.query('SELECT id FROM public.initial_consultations')).rows.length;
    await expect(doImport([{...rows[0],question_text:''}])).rejects.toThrow(/row/);
    await expect(doImport([rows[0],{...rows[1],question_ref:'q1'}])).rejects.toThrow(/Duplicate/);
    await expect(doImport(Array.from({length:2001},(_,index)=>({...rows[0],question_ref:String(index),source_row:index+2})))).rejects.toThrow(/2,000/);
    await expect(db.query(`SELECT public.import_initial_consultation($1,$2,'TSG01','Title','2026-10-20','file.xlsx','Sheet',1,'{"question_text":0,"original_answer":0}',$3)`,[crypto.randomUUID(),CLIENT,JSON.stringify(rows)])).rejects.toThrow(/column/);
    expect((await db.query('SELECT id FROM public.initial_consultations')).rows).toHaveLength(before);
  });
  it('persists remarks and optional scores, with optimistic concurrency checks and audit history',async()=>{
    await asUser(db,ADMIN);const id=await doImport(rows,'2026-10-23');const item=await firstItem(id);
    await db.query('SELECT public.save_consultation_item($1,$2,$3,$4::smallint,$5)',[item.id,item.revision,'Internal remarks',4,true]);
    expect((await db.query('SELECT consultant_remarks,consultant_score,review_status FROM public.initial_consultation_items WHERE id=$1',[item.id])).rows[0]).toEqual({consultant_remarks:'Internal remarks',consultant_score:4,review_status:'reviewed'});
    expect((await db.query('SELECT reviewed_count,scored_count,average_score FROM public.initial_consultations WHERE id=$1',[id])).rows[0]).toMatchObject({reviewed_count:1,scored_count:1,average_score:'4.00'});
    await expect(db.query('SELECT public.save_consultation_item($1,$2,\'Stale edit\',5::smallint,true)',[item.id,item.revision])).rejects.toThrow(/another administrator/);
    expect((await db.query('SELECT id FROM public.initial_consultation_audit WHERE consultation_id=$1',[id])).rows.length).toBe(2);
  });
  it('requires every item reviewed before finalizing and reopens later edits with an audit trail',async()=>{
    await asUser(db,ADMIN);const id=await doImport(rows,'2026-10-24');
    await expect(db.query("SELECT public.save_consultation_review($1,1,'Summary','reviewed')",[id])).rejects.toThrow(/every question/);
    const items=(await db.query<{id:string}>('SELECT id FROM public.initial_consultation_items WHERE consultation_id=$1',[id])).rows;
    for(const item of items)await db.query("SELECT public.save_consultation_item($1,1,'',NULL,true)",[item.id]);
    await db.query("SELECT public.save_consultation_review($1,3,'Reviewed summary','reviewed')",[id]);
    await db.query("SELECT public.save_consultation_item($1,2,'Correction',NULL,true)",[items[0].id]);
    expect((await db.query('SELECT status,observations FROM public.initial_consultations WHERE id=$1',[id])).rows[0]).toEqual({status:'in_review',observations:'Reviewed summary'});
  });
  it('blocks direct authenticated writes, invalid scores and stale summary saves',async()=>{
    await asUser(db,ADMIN);const id=await doImport(rows,'2026-10-25');const item=await firstItem(id);
    await expect(db.query("UPDATE public.initial_consultation_items SET original_answer='Forged' WHERE id=$1",[item.id])).rejects.toThrow(/permission denied/);
    await expect(db.query("SELECT public.save_consultation_item($1,1,'',6::smallint,true)",[item.id])).rejects.toThrow(/score/);
    await expect(db.query("SELECT public.save_consultation_review($1,0,'Stale','in_review')",[id])).rejects.toThrow(/changed/);
  });
  it('denies all client, anonymous and inactive-admin access to consultation data and RPCs',async()=>{
    await asUser(db,CLIENT);
    for(const table of ['initial_consultations','initial_consultation_items','initial_consultation_audit'])expect((await db.query(`SELECT * FROM public.${table}`)).rows).toHaveLength(0);
    await expect(db.query("SELECT * FROM public.find_consultation_clients('TSG01')")).rejects.toThrow(/administrator/);
    await expect(doImport()).rejects.toThrow(/administrator/);
    await expect(db.query('SELECT * FROM public.admin_maturity_assessments()')).rejects.toThrow(/administrator/);
    await expect(db.query("SELECT public.save_consultation_item($1,1,'Forged',5::smallint,true)",[crypto.randomUUID()])).rejects.toThrow(/administrator/);
    await expect(db.query("SELECT public.save_consultation_review($1,1,'Forged','reviewed')",[crypto.randomUUID()])).rejects.toThrow(/administrator/);
    await asUser(db,'','anon');
    await expect(db.query('SELECT * FROM public.initial_consultations')).rejects.toThrow(/permission denied/);
    await expect(db.query('SELECT * FROM public.admin_maturity_assessments()')).rejects.toThrow(/permission denied/);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=false WHERE id=$1',[ADMIN]);await asUser(db,ADMIN);
    expect((await db.query('SELECT * FROM public.initial_consultations')).rows).toHaveLength(0);
    await expect(db.query('SELECT * FROM public.admin_maturity_assessments()')).rejects.toThrow(/administrator/);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[ADMIN]);
  });
  it('rejects imports for inactive clients but preserves existing consultation records',async()=>{
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=false WHERE id=$1',[CLIENT]);await asUser(db,ADMIN);
    await expect(doImport(rows,'2026-10-26')).rejects.toThrow(/Reactivate/);
    expect((await db.query('SELECT id FROM public.initial_consultations WHERE client_user_id=$1',[CLIENT])).rows.length).toBeGreaterThan(0);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[CLIENT]);
  });
});

describe('new assessment restrictions and historical compatibility in PostgreSQL',()=>{
  it('accepts the full published Detailed scope and rejects new Quick or forged snapshots',async()=>{
    await asOwner(db);const detailed=await newAssessment();const quick=await newAssessment('quick');
    await asUser(db,CLIENT);
    await db.query('INSERT INTO public.client_assessment_scopes(owner_id,domain_ids) VALUES($1,ARRAY[\'hr\'])',[CLIENT]).catch(()=>{});
    // Client cannot set its own scope. A consultant assigns the scope instead.
    await asUser(db,ADMIN);await db.query('INSERT INTO public.client_assessment_scopes(owner_id,domain_ids) VALUES($1,ARRAY[\'hr\']) ON CONFLICT(owner_id) DO UPDATE SET domain_ids=EXCLUDED.domain_ids',[CLIENT]);
    await asUser(db,CLIENT);
    await db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[detailed.id,CLIENT,JSON.stringify(detailed.data)]);
    await expect(db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[quick.id,CLIENT,JSON.stringify(quick.data)])).rejects.toThrow(/Business Assessment/);
    const forged=await newAssessment();(forged.data.questionSnapshot[0] as {weight:number}).weight=10;
    await expect(db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[forged.id,CLIENT,JSON.stringify(forged.data)])).rejects.toThrow(/published question bank/);
    const repeated=await newAssessment();repeated.data.questionSnapshot[1]=repeated.data.questionSnapshot[0];
    await expect(db.query("INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,'draft',$3)",[repeated.id,CLIENT,JSON.stringify(repeated.data)])).rejects.toThrow(/duplicate question IDs/);
  });
  it('keeps legacy Quick drafts editable and submittable and leaves their snapshots unchanged',async()=>{
    await asUser(db,CLIENT);const before=(await db.query<{data:Record<string,unknown>}>('SELECT data FROM public.assessments WHERE id=$1',[legacyId])).rows[0].data;
    const data={...before,answers:{'legacy-question':{value:'unknown'}},stage:'submitted',submittedAt:'2026-10-20T12:00:00Z'};
    await db.query("UPDATE public.assessments SET stage='submitted',data=$2 WHERE id=$1",[legacyId,JSON.stringify(data)]);
    const after=(await db.query<{data:Record<string,unknown>}>('SELECT data FROM public.assessments WHERE id=$1',[legacyId])).rows[0].data;
    expect(after.type).toBe('quick');expect(after.questionSnapshot).toEqual(before.questionSnapshot);
    await asUser(db,ADMIN);
    await expect(db.query("UPDATE public.assessments SET data=jsonb_set(data,'{type}','\"detailed\"') WHERE id=$1",[legacyId])).rejects.toThrow(/type cannot be changed/);
  });
  it('uses server owner/release metadata, excludes drafts, and keeps assessment contact data out of analytics',async()=>{
    await asUser(db,ADMIN);
    const insights=(await db.query<{owner_id:string;review_status:string;data:Record<string,unknown>}>('SELECT * FROM public.admin_maturity_assessments()')).rows;
    expect(insights).toHaveLength(1);expect(insights[0].owner_id).toBe(CLIENT);expect(insights[0].review_status).toBe('pending');expect(insights[0].data.type).toBe('quick');
    expect(insights[0].data.company).not.toHaveProperty('contactEmail');
    await expect(db.query('SELECT * FROM public.admin_maturity_assessments(NULL,1001)')).rejects.toThrow(/Page size/);
    await asUser(db,OTHER);expect((await db.query('SELECT * FROM public.assessments')).rows).toHaveLength(0);
  });
  it('preserves released-report permissions, inactive-account blocking and all three notification event types',async()=>{
    await asOwner(db);
    await db.query("INSERT INTO public.reports(assessment_id,owner_id,storage_path) VALUES($1,$2,'private-report.pdf')",[legacyId,CLIENT]);
    await db.exec("INSERT INTO storage.objects(bucket_id,name) VALUES('assessment-reports','private-report.pdf')");
    await asUser(db,CLIENT);
    expect((await db.query('SELECT * FROM public.reports')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM storage.objects')).rows).toHaveLength(0);
    await expect(db.query('SELECT public.set_assessment_review_status($1,true)',[legacyId])).rejects.toThrow(/administrators/);
    await asUser(db,ADMIN);await db.query('SELECT public.set_assessment_review_status($1,true)',[legacyId]);
    expect((await db.query<{kind:string}>('SELECT kind FROM public.assessment_notifications WHERE assessment_id=$1 ORDER BY kind',[legacyId])).rows.map(row=>row.kind)).toEqual(['admin_submission','client_findings_ready','client_receipt']);
    await asUser(db,CLIENT);
    expect((await db.query('SELECT * FROM public.reports')).rows).toHaveLength(1);
    expect((await db.query('SELECT * FROM storage.objects')).rows).toHaveLength(1);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=false WHERE id=$1',[CLIENT]);await asUser(db,CLIENT);
    expect((await db.query('SELECT * FROM public.assessments')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM public.reports')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM storage.objects')).rows).toHaveLength(0);
    await asOwner(db);await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[CLIENT]);
  });
  it('pages real SQL results beyond 1,000 submissions without a hidden response ceiling',async()=>{
    await asOwner(db);
    await db.exec(`INSERT INTO public.assessments(id,owner_id,stage,data)
      SELECT id,'${OTHER}','submitted',jsonb_build_object('id',id,'type','detailed','stage','submitted','company',jsonb_build_object('organizationName','Test Organization','industry','Services'),
      'answers','{}'::jsonb,'questionSnapshot','[]'::jsonb,'submittedAt','2026-10-20T00:00:00Z','createdAt','2026-10-20T00:00:00Z','updatedAt','2026-10-20T00:00:00Z')
      FROM (SELECT gen_random_uuid() AS id FROM generate_series(1,1005)) seed`);
    await asUser(db,ADMIN);let after:string|null=null;const ids=new Set<string>();
    for(;;){const page:{id:string}[]=(await db.query<{id:string}>('SELECT id FROM public.admin_maturity_assessments($1::uuid,250)',[after])).rows;
      if(!page.length)break;for(const row of page)ids.add(row.id);after=page.at(-1)!.id;}
    expect(ids.size).toBe(1006);
  });

});
