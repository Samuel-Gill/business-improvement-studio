import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import assert from 'node:assert/strict';
const base=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const source=JSON.parse(readFileSync(resolve(base,'data/finance_business_process_source.json'),'utf8'));
const sql=readFileSync(resolve(base,'supabase/migrations/20261023000000_finance_business_process_question_import.sql'),'utf8');
const rows=source.questions;
assert.equal(rows.length,79);
assert.equal(new Set(rows.map(r=>r.businessProcess.toLowerCase())).size,79);
assert.equal(new Set(rows.map(r=>r.question.toLowerCase())).size,79);
for(const [i,r] of rows.entries()){
 assert.equal(r.domain,'Finance & Accounting');
 assert.equal(r.domainElement,'Business Process');
 assert.equal(r.id,`FIN-BP-${String(i+1).padStart(3,'0')}`);
 const escape=s=>"'"+s.replaceAll("'","''")+"'";
 const data=`(${i+1},${escape(r.id)},${escape(r.businessProcess)},${escape(r.question)})`;
 assert.ok(sql.includes(data),`Missing or changed source row ${i+1}: ${r.businessProcess}`);
}
assert.ok(sql.includes('BEGIN;') && sql.includes('COMMIT;'));
assert.ok(sql.includes("'domain','finance'"));
assert.ok(sql.includes("'domainElementId','business-process'"));
assert.ok(sql.includes("'transformationElementId','unclassified'"));
assert.ok(sql.includes("'classificationNeedsReview',true"));
assert.ok(sql.includes("'detailedAssessment',true"));
assert.ok(sql.includes("'quickAssessment',false"));
assert.ok(/UPDATE public\.question_bank q SET active=false/.test(sql));
assert.ok(!/\b(DROP TABLE|TRUNCATE|DELETE FROM public\.assessments|UPDATE public\.assessments)\b/i.test(sql));
console.log('PASS: 79 source questions exactly match SQL; domain/classification, retirement, and data safety checks passed.');
