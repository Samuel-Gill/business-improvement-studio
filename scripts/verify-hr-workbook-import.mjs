#!/usr/bin/env node
/** Offline, dependency-free integrity check for the SQL generated from the HR Assessment worksheet.
 * It DOES NOT connect to or change a Supabase database.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const sql=readFileSync(fileURLToPath(new URL('../supabase/migrations/20261021000000_import_hr_business_process_workbook.sql',import.meta.url)),'utf8');
const rows=[...sql.matchAll(/^  \((\d+),'(HR-\d{2}-\d{2})','((?:[^']|'')*)','((?:[^']|'')*)','(People|Organization|Process|Information|Technology)',([1-5]),(true|false)\)[,;]$/gm)].map(([,ordinal,id,category,question,popit,target,quick])=>({ordinal:Number(ordinal),id,category:category.replaceAll("''","'"),question:question.replaceAll("''","'"),popit,target:Number(target),quick:quick==='true'}));
assert.equal(rows.length,90,'Expected 90 imported workbook question rows');
assert.equal(new Set(rows.map(r=>r.id)).size,90,'Workbook question IDs must be unique');
assert.deepEqual(rows.map(r=>r.ordinal),Array.from({length:90},(_,i)=>i+1),'Questions must retain worksheet order');
const groups=new Map();
for (const row of rows) {
  assert.ok(row.question.trim(),'Questions cannot be empty');
  assert.equal(row.target,4,'Workbook targets must remain 4/5 reference values');
  assert.match(row.id,/^HR-\d{2}-\d{2}$/);
  const list=groups.get(row.category)||[];list.push(row);groups.set(row.category,list);
}
assert.equal(groups.size,18,'Expected 18 HR Function / Process Categories');
const popitValues=['People','Organization','Process','Information','Technology'];
for (const [category,group] of groups) {
  assert.equal(group.length,5,`Expected 5 questions in ${category}`);
  assert.deepEqual(group.map(q=>q.popit),popitValues,`Expected full POPIT coverage in ${category}`);
  assert.equal(group.filter(q=>q.quick).length,1,`Expected one Quick question in ${category}`);
}
assert.equal(rows.filter(q=>q.quick).length,18);
for (const popit of popitValues)assert.equal(rows.filter(q=>q.popit===popit).length,18);
assert.ok(sql.includes("'domainElementId','business-process'"),'Domain element mapping missing');
assert.ok(sql.includes("'transformationElementId',lower(r.popit)"),'POPIT mapping missing');
assert.ok(sql.includes('BEGIN;')&&sql.includes('COMMIT;'),'Migration should be transactional');
assert.ok(!/DELETE\s+FROM\s+(public\.)?(assessments|question_bank|reports)/i.test(sql),'Migration must not delete assessments, reports or questions');
console.log('HR import checks passed: 90 questions, 18 categories, 5 POPIT dimensions, 18 Quick / 90 Detailed; original IDs retained.');
