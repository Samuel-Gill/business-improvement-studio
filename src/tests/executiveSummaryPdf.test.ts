import {it} from 'vitest';
import assert from 'node:assert/strict';
import {makeDemoRecord} from '../data/demoData';
import {getRecommendations,recommendationStatuses,recommendationStatusLabel} from '../services/recommendationService';
import {makePdf} from '../services/pdfService';
import {analyzeAssessment} from '../services/scoringService';
import type {AssessmentRecord} from '../types/assessment';

const text=(pdf:Awaited<ReturnType<typeof makePdf>>)=>((pdf.internal as unknown as {pages:string[][]}).pages).flat().join('\n');
it('offers only the two current statuses and normalizes historical values without rewriting them',()=>{
  assert.deepEqual(recommendationStatuses,['To be Reviewed','Completed']);
  for(const status of [undefined,'Proposed','In progress','To be Reviewed'] as const){
    assert.equal(recommendationStatusLabel(status),'To be Reviewed');
  }
  for(const status of ['Done','Completed'] as const){
    assert.equal(recommendationStatusLabel(status),'Completed');
  }
  const original=makeDemoRecord('detailed');const first=getRecommendations(original)[0];
  assert.ok(getRecommendations(original).every(r=>r.status==='To be Reviewed'));
  for(const status of ['Proposed','In progress','Done','To be Reviewed','Completed'] as const){
    const record:AssessmentRecord={...original,recommendationEdits:{[first.id]:{status}}};
    assert.equal(getRecommendations(record).find(r=>r.id===first.id)?.status,recommendationStatusLabel(status));
    assert.equal(record.recommendationEdits?.[first.id].status,status);
    assert.deepEqual(analyzeAssessment(record),analyzeAssessment(original));
  }
});
it('prints remarks, statuses and title-case headings for both PDF audiences',async()=>{
  const original=makeDemoRecord('detailed');const [first,second]=getRecommendations(original);
  const record:AssessmentRecord={...original,executiveSummaryRemarks:'Review cash forecasting.\nAgree management priorities.',recommendationEdits:{[first.id]:{status:'To be Reviewed'},[second.id]:{status:'Completed'}}};
  for(const audience of ['client','admin'] as const){
    const pdf=await makePdf(record,audience);const content=text(pdf);
    for(const label of ['Executive Summary','Methodology And Limitations','Prioritized Improvement Blueprint','Review cash forecasting.','Agree management priorities.','Recommendation Status: To be Reviewed','Recommendation Status: Completed'])assert.ok(content.includes(label),`Missing PDF text: ${label}`);
    for(const old of ['Proposed','In progress','Done'])assert.ok(!content.includes(`Recommendation Status: ${old}`));
    assert.ok(!content.includes('Consultant Remarks'));
    // Remarks must precede the generated overview and all score cards.
    const summary=content.indexOf('(Executive Summary) Tj',content.indexOf('(Executive Summary) Tj')+1);
    const firstRemark=content.indexOf('Review cash forecasting.');
    const lastRemark=content.indexOf('Agree management priorities.');
    const overview=content.indexOf('This detailed assessment reviews');
    assert.ok(summary>=0 && summary<firstRemark && firstRemark<lastRemark && lastRemark<overview);
    assert.ok(overview<content.indexOf('Overall Maturity'));
    if(audience==='admin')assert.ok(content.includes('Full Assessment Response Register'));
  }
  const noRemarks=text(await makePdf({...record,executiveSummaryRemarks:'  '},'client'));
  assert.ok(!noRemarks.includes('Consultant Remarks'));
  assert.ok(!noRemarks.includes('Review cash forecasting.'));
  assert.ok(noRemarks.includes('This detailed assessment reviews'));
});
it('keeps long multiline remarks and their final sentence on continuation pages',async()=>{
  const record={...makeDemoRecord('detailed'),executiveSummaryRemarks:Array.from({length:45},(_,i)=>`Review point ${i+1}: Validate evidence and agree priorities with management.`).join('\n')+'\nFINAL REMARK END.'};
  const pdf=await makePdf(record,'client');const content=text(pdf);
  assert.ok(record.executiveSummaryRemarks.length<=4000);
  assert.ok(content.includes('Executive Summary \\(Continued\\)')||content.includes('Executive Summary (Continued)'));
  assert.ok(content.includes('FINAL REMARK END.'));
  assert.ok(content.indexOf('FINAL REMARK END.')<content.indexOf('This detailed assessment reviews'));
});
