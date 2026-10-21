import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import type {PGlite} from '@electric-sql/pglite';
import {ADMIN,CLIENT,OTHER,asOwner,asUser,createStudioDatabase,migrationText} from './helpers/studioDatabase';

const DELETE_MIGRATION='20261025000000_delete_initial_consultation.sql';
const sampleItems=[
  {source_row:2,question_ref:'Q01',question_text:'How are month-end close tasks tracked?',original_answer:'We use a shared spreadsheet.',topic:'Finance',imported_notes:'Sample answer'},
  {source_row:3,question_ref:'Q02',question_text:'Who verifies supplier bank changes?',original_answer:'Accounts payable.',topic:'Controls',imported_notes:''}
];
let db:PGlite;
async function importFor(clientId=CLIENT,username='TSG01'){
  const requestId=crypto.randomUUID();
  const result=await db.query<{id:string}>(
    `SELECT public.import_initial_consultation($1::uuid,$2::uuid,$3::text,'Initial Discovery','2026-10-20'::date,
     'sample.xlsx','Initial Consultation',1,'{"question_ref":0,"question_text":1,"original_answer":2}'::jsonb,$4::jsonb) AS id`,
    [requestId,clientId,username,JSON.stringify(sampleItems)]
  );
  return result.rows[0].id;
}
async function revision(id:string){
  const result=await db.query<{revision:number}>('SELECT revision FROM public.initial_consultations WHERE id=$1',[id]);
  return result.rows[0]?.revision;
}
async function count(table:'initial_consultations'|'initial_consultation_items'|'initial_consultation_audit',id:string){
  const result=await db.query<{n:number}>(`SELECT count(*)::integer AS n FROM public.${table} WHERE ${table==='initial_consultations'?'id':'consultation_id'}=$1`,[id]);
  return result.rows[0].n;
}

beforeAll(async()=>{
  db=await createStudioDatabase();
  await db.exec(await migrationText());
  await db.exec(await migrationText(DELETE_MIGRATION));
});
afterAll(async()=>{await db?.close();});

describe('administrator-only permanent consultation deletion',()=>{
  it('removes parent, original answers, review scores and audit entries; allows exact same workbook again',async()=>{
    await asUser(db,ADMIN);
    const first=await importFor();
    const other=await importFor(OTHER,'TSG02');
    const item=(await db.query<{id:string;revision:number}>('SELECT id,revision FROM public.initial_consultation_items WHERE consultation_id=$1 ORDER BY position LIMIT 1',[first])).rows[0];
    await db.query('SELECT public.save_consultation_item($1,$2,$3,4::smallint,true)',[item.id,item.revision,'Check authorization documentation']);
    expect(await count('initial_consultation_audit',first)).toBeGreaterThan(1);
    const current=await revision(first);
    const result=await db.query<{deleted:boolean}>('SELECT public.delete_initial_consultation($1,$2) AS deleted',[first,current]);
    expect(result.rows[0].deleted).toBe(true);
    expect(await count('initial_consultations',first)).toBe(0);
    expect(await count('initial_consultation_items',first)).toBe(0);
    expect(await count('initial_consultation_audit',first)).toBe(0);
    expect(await count('initial_consultations',other)).toBe(1);
    expect(await count('initial_consultation_items',other)).toBe(2);
    const importedAgain=await importFor();
    expect(importedAgain).not.toBe(first);
    expect(await count('initial_consultation_items',importedAgain)).toBe(2);
  });

  it('requires a current revision and does not partially delete on stale revision',async()=>{
    await asUser(db,ADMIN);
    const id=await importFor(); // identical data for this client returns the still-existing one
    const oldRevision=await revision(id);
    const item=(await db.query<{id:string;revision:number}>('SELECT id,revision FROM public.initial_consultation_items WHERE consultation_id=$1 LIMIT 1',[id])).rows[0];
    await db.query('SELECT public.save_consultation_item($1,$2,$3,NULL::smallint,true)',[item.id,item.revision,'New review']);
    await expect(db.query('SELECT public.delete_initial_consultation($1,$2)',[id,oldRevision])).rejects.toThrow(/updated by another administrator/);
    expect(await count('initial_consultations',id)).toBe(1);
    expect(await count('initial_consultation_items',id)).toBe(2);
  });

  it('denies client access and refuses missing or already-deleted records',async()=>{
    await asUser(db,ADMIN);
    const id=await importFor();
    const current=await revision(id);
    await asUser(db,CLIENT);
    await expect(db.query('SELECT public.delete_initial_consultation($1,$2)',[id,current])).rejects.toThrow(/administrator/);
    await asUser(db,OTHER);
    await expect(db.query('SELECT public.delete_initial_consultation($1,$2)',[id,current])).rejects.toThrow(/administrator/);
    await asUser(db,ADMIN);
    expect(await count('initial_consultations',id)).toBe(1);
    await expect(db.query('SELECT public.delete_initial_consultation($1,$2)',[crypto.randomUUID(),1])).rejects.toThrow(/no longer exists/);
    await expect(db.query('SELECT public.delete_initial_consultation($1,$2)',[id,0])).rejects.toThrow(/reload its current revision/);
  });

  it('rejects inactive administrators and preserves unrelated question bank/assessment records',async()=>{
    await asUser(db,ADMIN);
    const id=await importFor();
    const current=await revision(id);
    await asOwner(db);
    const before=await db.query<{questions:number;assessments:number}>(
      'SELECT (SELECT count(*)::integer FROM public.question_bank) AS questions, (SELECT count(*)::integer FROM public.assessments) AS assessments'
    );
    await db.query('UPDATE public.profiles SET is_active=false WHERE id=$1',[ADMIN]);
    await asUser(db,ADMIN);
    await expect(db.query('SELECT public.delete_initial_consultation($1,$2)',[id,current])).rejects.toThrow(/administrator/);
    await asOwner(db);
    await db.query('UPDATE public.profiles SET is_active=true WHERE id=$1',[ADMIN]);
    await asUser(db,ADMIN);
    await db.query('SELECT public.delete_initial_consultation($1,$2)',[id,current]);
    await asOwner(db);
    const after=await db.query<{questions:number;assessments:number}>(
      'SELECT (SELECT count(*)::integer FROM public.question_bank) AS questions, (SELECT count(*)::integer FROM public.assessments) AS assessments'
    );
    expect(after.rows).toEqual(before.rows);
  });
});
