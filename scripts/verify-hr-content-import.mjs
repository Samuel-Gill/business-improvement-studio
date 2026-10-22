import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const fixture=JSON.parse(readFileSync(new URL('./data/tsg_hr_content_20261021_questions.json',import.meta.url),'utf8'));
const sql=readFileSync(new URL('../supabase/migrations/20261028000000_hr_content_questions.sql',import.meta.url),'utf8');
const items=fixture.items;
assert.equal(fixture.source.filename,'HR Content.eml');
assert.equal(fixture.source.sha256,'48cb43906021e19d515489ab9c4fb5062993874a78180172084eaf37a07f4f31');
assert.equal(fixture.importBatch,'tsg-hr-content-20261021');
assert.equal(items.length,367);
assert.equal(new Set(items.map(q=>q.id)).size,367);
const keys=['ordinal','id','domain','element','categoryId','categoryName','detailId','detailName','kind','processCategory','subprocess','question'];
const rows=[...sql.matchAll(/^  \((\d+), (.*)\)[,;]$/gm)];
assert.equal(rows.length,367,'SQL must contain every original source row');
const ids=new Set(items.map(q=>q.id));
const missing=new Set(['HRP-16-05','HRP-31-05','HRP-32-05']);
assert.deepEqual(new Set(fixture.source.missingBusinessProcessIds),missing);
for(let area=1;area<=35;area++)for(let detail=1;detail<=5;detail++){
  const id=`HRP-${String(area).padStart(2,'0')}-${String(detail).padStart(2,'0')}`;
  assert.equal(ids.has(id),!missing.has(id),`Preserve the actual source gap: ${id}`);
}
for(let object=1;object<=92;object++)for(const suffix of ['A','B'])assert(ids.has(`HRM-${String(object).padStart(3,'0')}-${suffix}`));
for(let target=1;target<=11;target++)assert(ids.has(`HRI-${String(target).padStart(2,'0')}`));
for(let i=0;i<items.length;i++){
  const q=items[i];
  const values=[Number(rows[i][1]),...[...rows[i][2].matchAll(/'((?:''|[^'])*)'/g)].map(m=>m[1].replaceAll("''","'"))];
  assert.deepEqual(values,keys.map(key=>q[key]),`SQL differs from source fixture at ${q.id}`);
  assert.equal(q.ordinal,i+1);
  assert(q.question.length>=20&&q.question.endsWith('?'));
  for(const key of ['processCategory','subprocess','question'])assert.equal(q[key],q[key].replace(/\s+/gu,' ').trim());
  assert(!('popit' in q)&&!('targetRating' in q),'Do not infer source classifications or target scores');
  if(q.id.startsWith('HRP-')){
    assert.equal(q.sourceDomain,'Human Resource');assert.equal(q.domainElement,'Business Process');
    assert.equal(q.domain,'hr');assert.equal(q.element,'business-process');assert.equal(q.kind,'subprocess');
    assert.equal(q.categoryName,q.processCategory);assert.equal(q.detailName,q.subprocess);
    assert.equal(q.categoryId,`tsg-hr-bp-area-${q.id.split('-')[1]}`);
    assert.equal(q.detailId,`tsg-hr-bp-activity-${q.id.slice(4)}`);
  }else if(q.id.startsWith('HRM-')){
    assert.equal(q.sourceDomain,'Human Resource');assert.equal(q.domainElement,'Master Data');
    assert.equal(q.domain,'hr');assert.equal(q.element,'master-data');assert.equal(q.kind,'master-data');
    assert.equal(q.categoryName,q.processCategory);assert.equal(q.detailName,q.subprocess);
    assert.equal(q.detailId,`tsg-hr-md-object-${q.id.split('-')[1]}`);
  }else{
    assert.equal(q.sourceDomain,'Integration');assert.equal(q.domainElement,'Integration');
    assert.equal(q.domain,'integration');assert.equal(q.element,'integration');assert.equal(q.kind,'subprocess');
    assert.equal(q.categoryId,'tsg-int-hr-cross-module');assert.equal(q.categoryName,'Human Resource Interfaces');
    assert.equal(q.detailName,q.processCategory);assert.equal(q.detailId,`tsg-int-hr-target-${q.id.split('-')[1]}`);
  }
}
const bp=items.filter(q=>q.element==='business-process'),md=items.filter(q=>q.element==='master-data');
assert.equal(bp.length,172);assert.equal(md.length,184);assert.equal(items.filter(q=>q.element==='integration').length,11);
assert.equal(new Set(bp.map(q=>q.categoryId)).size,35);
assert.equal(new Set(bp.map(q=>q.detailId)).size,172);
assert.equal(new Set(md.map(q=>q.categoryId)).size,20);
assert.equal(new Set(md.map(q=>q.detailId)).size,92);
for(const object of new Set(md.map(q=>q.detailId))){
  const pair=md.filter(q=>q.detailId===object);
  assert.equal(pair.length,2);assert.equal(pair[0].categoryId,pair[1].categoryId);assert.equal(pair[0].detailName,pair[1].detailName);
}
assert(!/\b(?:UPDATE|DELETE\s+FROM|TRUNCATE|DROP\s+TABLE|ALTER\s+TABLE)\s+public\./i.test(sql),'Import must remain additive');
assert(!/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION|CREATE\s+POLICY|\b(?:GRANT|REVOKE)\b/i.test(sql),'Existing security and application functions must stay intact');
assert(!sql.includes("'transformationElementId'"));
assert(sql.includes('ON CONFLICT(id) DO NOTHING'));
assert(sql.includes('BEGIN;')&&sql.trimEnd().endsWith('COMMIT;'));
console.log(`PASS: ${items.length} original source IDs, exact normalized wording and SQL mappings (${fileURLToPath(new URL('./data/tsg_hr_content_20261021_questions.json',import.meta.url))}).`);
console.log('PASS: 172 Business Process / 35 categories, 184 Master Data / 20 areas / 92 objects, 11 Integration targets.');
console.log('PASS: source gaps preserved; no inferred POPIT/targets; no existing-row updates or security changes.');
