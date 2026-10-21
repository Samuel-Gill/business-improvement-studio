import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=JSON.parse(fs.readFileSync(path.join(root,'data/finance_master_data_source.json'),'utf8'));
const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261024000000_finance_master_data_questions.sql'),'utf8');
const rows=source.items;
assert.equal(source.domain,'finance');
assert.equal(source.domainElement,'master-data');
assert.equal(rows.length,40);
assert.equal(new Set(rows.map(r=>r.areaId)).size,13);
for(const field of ['id','objectId','dataObject','question']){
  assert.equal(new Set(rows.map(r=>r[field].toLowerCase().trim())).size,40,`duplicate ${field}`);
}
const expected=rows.map((row,i)=>i+1);
assert.deepEqual(rows.map(r=>r.ordinal),expected);
for(const row of rows){
  assert.ok(row.question.length>=55&&row.question.length<=500,`Invalid question length: ${row.id}`);
  assert.ok(row.question.endsWith('?'),`Question lacks interrogative: ${row.id}`);
  assert.equal(row.popit,'information');
  assert.equal(row.id,`FIN-MD-${String(row.ordinal).padStart(3,'0')}`);
  for(const value of [row.id,row.objectId,row.areaId,row.area,row.dataObject,row.question]){
    assert.ok(sql.includes(value.replaceAll("'","''")),`SQL missing original value for ${row.id}: ${value}`);
  }
  const idPattern=new RegExp(`\\(\\s*${row.ordinal}\\s*,\\s*'${row.id}'`, 'g');
  assert.equal([...sql.matchAll(idPattern)].length,1,`Question not inserted exactly once: ${row.id}`);
}
assert.match(sql,/ON CONFLICT\s*\(id\) DO NOTHING/i);
assert.match(sql,/ALTER TABLE public\.master_data_objects ENABLE ROW LEVEL SECURITY/i);
assert.match(sql,/CREATE POLICY "tsg master data objects admin insert"/i);
assert.match(sql,/validate_tsg_master_data_object/);
assert.doesNotMatch(sql,/\b(?:UPDATE\s+public\.question_bank|DELETE\s+FROM\s+public\.question_bank|TRUNCATE\s+(?:TABLE\s+)?public\.question_bank|DROP\s+TABLE\s+public\.question_bank)\b/i);
console.log(`PASS: ${rows.length} newly authored Master Data questions, ${new Set(rows.map(r=>r.areaId)).size} areas, all catalog IDs / labels / questions cross-checked against SQL.`);
console.log('PASS: no existing question-bank rows updated, deleted or retired; master-data object RLS/validation present.');
