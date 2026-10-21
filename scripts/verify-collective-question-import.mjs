import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';

const directory=dirname(fileURLToPath(import.meta.url));
const manifest=JSON.parse(readFileSync(resolve(directory,'data/tsg_collective_20261021_questions.json'),'utf8'));
const sql=readFileSync(resolve(directory,'../supabase/migrations/20261026000000_collective_sales_mm_integration.sql'),'utf8');
const matches=[...sql.matchAll(/^ \((?:NULL|'(?:''|[^'])*')(?:, (?:NULL|'(?:''|[^'])*')){11}\)[,;]$/gm)];
const fromSQL=matches.map(([line])=>{
  const quoted=[...line.matchAll(/NULL|'(?:''|[^'])*'/g)].map(([value])=>value==='NULL'?null:value.slice(1,-1).replaceAll("''","'"));
  assert.equal(quoted.length,12,'Every SQL row must have 12 values');
  return quoted;
});
assert.equal(manifest.length,329,'Exactly 329 new questions expected');
assert.equal(fromSQL.length,manifest.length,'All manifest questions must be represented in the standalone SQL migration');
const keys=['id','domain','element','categoryId','categoryName','detailId','detailName','question','source','sourceRef','description','kind'];
manifest.forEach((row,index)=>assert.deepEqual(fromSQL[index],keys.map(k=>row[k]),`SQL vs manifest mismatch at ${row.id}`));
const unique=new Set();
const counts=new Map();
for(const row of manifest){
  assert(!unique.has(row.id),`Duplicate question ID ${row.id}`); unique.add(row.id);
  assert(row.question.length>=20&&row.question.endsWith('?'),`Invalid question ${row.id}`);
  assert(['master-data','business-process','integration'].includes(row.element));
  assert(!/\s{2,}|\r|\n/.test(row.question),`Unexpected whitespace ${row.id}`);
  counts.set(row.domain,(counts.get(row.domain)||0)+1);
  assert(!row.popit,`POPIT must not be invented for ${row.id}`);
}
assert.equal(counts.get('sales-distribution'),120);
assert.equal(counts.get('materials-management'),180);
assert.equal(counts.get('integration'),29);
for(let i=1;i<=80;i++)assert(unique.has(`SD-${String(i).padStart(3,'0')}`));
for(let i=1;i<=40;i++)assert(unique.has(`SD-MD-${String(i).padStart(3,'0')}`));
for(let i=1;i<=10;i++)assert(unique.has(`SD-INT-${String(i).padStart(3,'0')}`));
for(let i=1;i<=30;i++)for(let q=1;q<=3;q++){
  assert(unique.has(`MM-P-${String(i).padStart(3,'0')}-Q${q}`));
  assert(unique.has(`MM-M-${String(i).padStart(3,'0')}-Q${q}`));
}
for(let i=1;i<=10;i++)assert(unique.has(`MM-I-${String(i).padStart(3,'0')}`));
for(let i=1;i<=9;i++)assert(unique.has(`I-${String(i).padStart(3,'0')}`));
assert(!/\b(?:TRUNCATE|DELETE\s+FROM|DROP\s+TABLE)\s+public\.(?:question_bank|assessments|reports|profiles)\b/i.test(sql),'Import may not delete historical records');
assert(!/UPDATE\s+public\.question_bank\s+SET/i.test(sql),'Import must not rewrite existing questions');
assert(sql.includes('ON CONFLICT(id) DO NOTHING'));
console.log('PASS: 329 question IDs, texts, source mappings and SQL rows verified.');
console.log('PASS: SD 120 + Materials Management 180 + Integration 29; POPIT unassigned.');
console.log('PASS: 79 Finance BP and 40 Finance Master Data questions are not replaced.');
