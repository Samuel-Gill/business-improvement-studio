import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=dirname(fileURLToPath(import.meta.url));
const questions=JSON.parse(readFileSync(resolve(dir,'data/tsg_customer_service_20261021_questions.json'),'utf8'));
const sql=readFileSync(resolve(dir,'../supabase/migrations/20261027000000_customer_service_questions.sql'),'utf8');
const rows=[...sql.matchAll(/^  \((?:NULL|'(?:''|[^'])*')(?:, (?:NULL|'(?:''|[^'])*')){11}\)[,;]$/gm)];
const keys=['id','domain','element','categoryId','categoryName','detailId','detailName','question','source','sourceRef','description','kind'];
assert.equal(questions.length,162);
assert.equal(rows.length,162,'Every question must be present in the SQL');
const decode=(text)=>[...text.matchAll(/NULL|'(?:''|[^'])*'/g)].map(([x])=>x==='NULL'?null:x.slice(1,-1).replaceAll("''","'"));
for(let i=0;i<questions.length;i++){
  const q=questions[i];
  assert.deepEqual(decode(rows[i][0]),keys.map(k=>q[k]),`SQL row ${i+1} differs from ${q.id}`);
  assert(q.question.length>=20&&q.question.endsWith('?'),`Incomplete question ${q.id}`);
  assert(!q.question.includes('\n'));
  assert(!('popit' in q),`POPIT must be unset: ${q.id}`);
}
const ids=new Set(questions.map(q=>q.id));
assert.equal(ids.size,162,'Question IDs must be unique');
for(let n=1;n<=36;n++)for(let i=1;i<=2;i++)assert(ids.has(`CS-P-${String(n).padStart(2,'0')}.${i}`));
for(let n=1;n<=40;n++)for(let i=1;i<=2;i++)assert(ids.has(`CS-M-${String(n).padStart(2,'0')}.${i}`));
for(let n=1;n<=10;n++)assert(ids.has(`CS-INT-${String(n).padStart(3,'0')}`));
assert.equal(questions.filter(q=>q.domain==='customer-service'&&q.element==='business-process').length,72);
assert.equal(questions.filter(q=>q.domain==='customer-service'&&q.element==='master-data').length,80);
assert.equal(questions.filter(q=>q.domain==='integration'&&q.element==='integration').length,10);
assert.equal(new Set(questions.filter(q=>q.element==='business-process').map(q=>q.categoryId)).size,36);
assert.equal(new Set(questions.filter(q=>q.element==='master-data').map(q=>q.detailId)).size,40);
assert(!/\b(?:TRUNCATE|DELETE\s+FROM|DROP\s+TABLE)\s+public\./i.test(sql));
assert(!/UPDATE\s+public\.question_bank\s+SET/i.test(sql));
assert(sql.includes('ON CONFLICT(id) DO NOTHING'));
console.log('PASS: all 162 imported IDs, question texts and mappings exactly match the SQL.');
console.log('PASS: 72 Business Process + 80 Master Data + 10 Integration, 40 data objects.');
console.log('PASS: no invented POPIT values, no existing Question Bank updates or retirements.');
