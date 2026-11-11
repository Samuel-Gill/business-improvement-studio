import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import type {PGlite} from '@electric-sql/pglite';
import {createStudioDatabase,migrationText} from './helpers/studioDatabase';

let db:PGlite;
const originalIntegration='Cross-module and interface controls between SAP and operational/financial processes.';
const originalOcm='SAP organizational change strategy, stakeholders, readiness, communication, adoption and data governance.';
const newIntegration='Cross-module interfaces and data controls across operational and financial processes.';
const newOcm='Organizational change strategy, stakeholder alignment, readiness, communication, adoption and data governance.';
const migration='20261107000000_vendor_neutral_assessment_descriptions.sql';

beforeAll(async()=>{
  db=await createStudioDatabase();
  // Reproduce the documented import state regardless of which optional
  // subsequent assessment imports have been installed by this test checkout.
  await db.exec(await migrationText('20261022000000_consultations_and_maturity_insights.sql'));
  const {readdir}=await import('node:fs/promises');
  const names=(await readdir(new URL('../../supabase/test-fixtures/legacy-migrations/',import.meta.url)))
    .filter(name=>name.endsWith('.sql') && name>'20261022000000_consultations_and_maturity_insights.sql' && name<migration).sort();
  for(const name of names)await db.exec(await migrationText(name));
});
afterAll(async()=>{await db?.close();});

async function description(id:string){
  const r=await db.query<{description:string}>('SELECT description FROM public.assessment_domains WHERE id=$1',[id]);
  return r.rows[0]?.description;
}

describe('vendor-neutral assessment descriptions',()=>{
  it('corrects imported descriptions without changing questions, report data, or unrelated catalog records',async()=>{
    expect(await description('integration')).toBe(originalIntegration);
    if(!(await description('ocm'))) {
      await db.query('INSERT INTO public.assessment_domains(id,label,description,position) VALUES($1,$2,$3,99)',
        ['ocm','Organizational Change Management',originalOcm]);
    }
    const before=await db.query<{count:number;fingerprint:string}>(
      `SELECT count(*)::integer AS count, md5(string_agg(id || content::text || active::text, ',' ORDER BY id)) AS fingerprint FROM public.question_bank`);
    const domainBefore=await db.query<{id:string;description:string}>(
      "SELECT id,description FROM public.assessment_domains WHERE id NOT IN ('integration','ocm') ORDER BY id");
    await db.exec(await migrationText(migration));
    expect(await description('integration')).toBe(newIntegration);
    expect(await description('ocm')).toBe(newOcm);
    expect((await db.query('SELECT id,description FROM public.assessment_domains WHERE id NOT IN (\'integration\',\'ocm\') ORDER BY id')).rows).toEqual(domainBefore.rows);
    const after=await db.query<{count:number;fingerprint:string}>(
      `SELECT count(*)::integer AS count, md5(string_agg(id || content::text || active::text, ',' ORDER BY id)) AS fingerprint FROM public.question_bank`);
    expect(after.rows).toEqual(before.rows);
    await db.exec(await migrationText(migration));
    expect(await description('integration')).toBe(newIntegration);
    expect(await description('ocm')).toBe(newOcm);
  });
  it('preserves administrator-edited descriptions rather than replacing custom wording',async()=>{
    const custom='Custom process and controls description approved by the administrator.';
    await db.query('UPDATE public.assessment_domains SET description=$1 WHERE id=$2',[custom,'integration']);
    await db.exec(await migrationText(migration));
    expect(await description('integration')).toBe(custom);
  });
});
