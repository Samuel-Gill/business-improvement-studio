import {it} from 'vitest';
import assert from 'node:assert/strict';
import {makeDemoRecord} from '../data/demoData';
import {getRecommendations,recommendationStatuses,recommendationStatusLabel} from '../services/recommendationService';
import {makePdf} from '../services/pdfService';
import {analyzeAssessment} from '../services/scoringService';
import type {AssessmentRecord} from '../types/assessment';

const text=(pdf:Awaited<ReturnType<typeof makePdf>>)=>((pdf.internal as unknown as {pages:string[][]}).pages).flat().join('\n');
it('displays legacy Done as Completed and includes both new statuses in the dropdown choices',()=>{
  assert.deepEqual(recommendationStatuses,['Proposed','In progress','To be Reviewed','Completed']);
  assert.equal(recommendationStatusLabel('Done'),'Completed');
  const original=makeDemoRecord('detailed');const first=getRecommendations(original)[0];
  const record:AssessmentRecord={...original,recommendationEdits:{[first.id]:{status:'Done'}}};
  assert.equal(getRecommendations(record).find(r=>r.id===first.id)?.status,'Completed');
  assert.equal(record.recommendationEdits?.[first.id].status,'Done');
  assert.deepEqual(analyzeAssessment(record),analyzeAssessment(original));
});
it('prints remarks, statuses and title-case headings for both PDF audiences',async()=>{
  const original=makeDemoRecord('detailed');const [first,second]=getRecommendations(original);
  const record:AssessmentRecord={...original,executiveSummaryRemarks:'Review cash forecasting.\nAgree management priorities.',recommendationEdits:{[first.id]:{status:'To be Reviewed'},[second.id]:{status:'Completed'}}};
  for(const audience of ['client','admin'] as const){
    const pdf=await makePdf(record,audience);const content=text(pdf);
    for(const label of ['Executive Summary','Consultant Remarks','Methodology And Limitations','Prioritized Improvement Blueprint','Review cash forecasting.','Agree management priorities.','Recommendation Status: To be Reviewed','Recommendation Status: Completed'])assert.ok(content.includes(label),`Missing PDF text: ${label}`);
    assert.ok(content.indexOf('Consultant Remarks')<content.indexOf('Strongest Assessed Domains'));
    if(audience==='admin')assert.ok(content.includes('Full Assessment Response Register'));
  }
  const noRemarks=text(await makePdf({...record,executiveSummaryRemarks:'  '},'client'));
  assert.ok(!noRemarks.includes('Consultant Remarks'));
});
it('keeps long multiline remarks and their final sentence on continuation pages',async()=>{
  const record={...makeDemoRecord('detailed'),executiveSummaryRemarks:Array.from({length:45},(_,i)=>`Review point ${i+1}: Validate evidence and agree priorities with management.`).join('\n')+'\nFINAL REMARK END.'};
  const pdf=await makePdf(record,'client');const content=text(pdf);
  assert.ok(record.executiveSummaryRemarks.length<=4000);
  assert.ok(content.includes('Executive Summary \\(Continued\\)')||content.includes('Executive Summary (Continued)'));
  assert.ok(content.includes('FINAL REMARK END.'));
  assert.ok(content.indexOf('FINAL REMARK END.')<content.indexOf('Strongest Assessed Domains'));
});
