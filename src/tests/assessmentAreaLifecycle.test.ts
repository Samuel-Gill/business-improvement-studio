import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {readdir} from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import {ADMIN,CLIENT,asOwner,asUser,createStudioDatabase,migrationText} from './helpers/studioDatabase';

let db:PGlite;
const n=async(sql:string)=>Number((await db.query<{n:number}>(sql)).rows[0].n);

beforeAll(async()=>{
  db=await createStudioDatabase();
  await db.exec(await migrationText());
  const names=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql')&&name>'20261022000000_consultations_and_maturity_insights.sql').sort();
  for(const name of names)await db.exec(await migrationText(name));
});
afterAll(async()=>{await db?.close();});

describe('administrator management of built-in assessment areas',()=>{
  it('restores and archives Operations, permits another built-in archive, and preserves frozen history on deletion',async()=>{
    // The previous legacy Operations migration leaves 15 inactive OPE questions.
    await asOwner(db);
    const original=(await db.query<{content:Record<string,unknown>}>("SELECT content FROM public.question_bank WHERE id='OPE-01'")).rows[0].content;
    const id=crypto.randomUUID();
    const snapshot={id,stage:'submitted',type:'detailed',selectedDomains:['operations'],questionSnapshot:[original],
      answers:{'OPE-01':{value:'Established'}},domainNames:{operations:'Operations & Process'}};
    await db.query('INSERT INTO public.assessments(id,owner_id,stage,data) VALUES($1,$2,$3,$4)',
      [id,CLIENT,'submitted',JSON.stringify(snapshot)]);
    await db.query('INSERT INTO public.reports(assessment_id,owner_id,storage_path) VALUES($1,$2,$3)',
      [id,CLIENT,'history/operations-report.pdf']);

    await asUser(db,ADMIN);
    await db.query("SELECT public.archive_custom_assessment_domain('operations',true)");
    expect(await n("SELECT count(*)::integer n FROM public.assessment_domains WHERE id='operations' AND active")).toBe(1);
    expect(await n("SELECT count(*)::integer n FROM public.question_bank WHERE content->>'domain'='operations' AND active")).toBe(0);
    await expect(db.query("SELECT public.delete_archived_assessment_domain('operations')"))
      .rejects.toThrow(/Archive this assessment area/);
    await db.query("SELECT public.archive_custom_assessment_domain('operations',false)");
    expect(await n("SELECT count(*)::integer n FROM public.assessment_domains WHERE id='operations' AND NOT active")).toBe(1);

    expect(await n("SELECT count(*)::integer n FROM public.question_bank WHERE active AND content->>'domain'='finance'")).toBeGreaterThan(0);
    await db.query("SELECT public.archive_custom_assessment_domain('finance',false)");
    expect(await n("SELECT count(*)::integer n FROM public.question_bank WHERE active AND content->>'domain'='finance'")).toBe(0);
    await db.query("SELECT public.archive_custom_assessment_domain('finance',true)");
    expect(await n("SELECT count(*)::integer n FROM public.assessment_domains WHERE id='finance' AND active")).toBe(1);
    await expect(db.query("SELECT public.delete_archived_assessment_domain('finance')"))
      .rejects.toThrow(/Built-in assessment areas/);

    const deleted=await db.query<{result:{deletedQuestions:number;deletedDataObjects:number}}>(
      "SELECT public.delete_archived_assessment_domain('operations') AS result");
    expect(deleted.rows[0].result.deletedQuestions).toBe(15);
    expect(await n("SELECT count(*)::integer n FROM public.assessment_domains WHERE id='operations'")).toBe(0);
    expect(await n("SELECT count(*)::integer n FROM public.question_bank WHERE content->>'domain'='operations'")).toBe(0);
    expect(await n(`SELECT count(*)::integer n FROM public.assessments WHERE id='${id}' AND data->'questionSnapshot'->0->>'id'='OPE-01'`)).toBe(1);
    expect(await n(`SELECT count(*)::integer n FROM public.reports WHERE assessment_id='${id}'`)).toBe(1);
  });

  it('denies client calls to the admin lifecycle RPCs',async()=>{
    await asUser(db,CLIENT);
    await expect(db.query("SELECT public.archive_custom_assessment_domain('legal',false)"))
      .rejects.toThrow(/administrator/i);
    await expect(db.query("SELECT public.delete_archived_assessment_domain('finance')"))
      .rejects.toThrow(/administrator/i);
  });
});
