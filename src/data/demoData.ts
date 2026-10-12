import {assessmentQuestions,QUESTION_BANK_VERSION} from './assessmentQuestions';
import {resolveChoices} from '../services/scoringService';
import type {Answer,AnswerValue,AssessmentRecord,AssessmentType,CompanyInfo,Domain} from '../types/assessment';
const company:CompanyInfo={
  organizationName:'Riverbend Supply Co.',industry:'Wholesale & distribution',organizationSize:'11–50 employees',
  contactPerson:'Alex Morgan (fictional)',contactEmail:'demo@example.org', assessmentType:'detailed',consent:true,
  countryState:'Sample jurisdiction',revenueRange:'1M–5M',yearsInBusiness:8,employees:36,
  mainChallenges:'Manual inventory handoffs, inconsistent cash forecasting and aging technology.',
  assessmentReason:'Identify immediate priorities for the next quarter.'
};
const target:Record<Domain,number>={legal:3.7,finance:2.45,operations:2.9,hr:3.6,technology:2.15};
function demoResponse(type:AssessmentType,q:typeof assessmentQuestions[number],i:number):AnswerValue{
  if(q.responseType==='date')return '2026-09-15';
  if(q.responseType==='currency')return 2800000;
  if(q.responseType==='percentage')return q.domain==='finance'?23:q.domain==='hr'?11:84;
  if(q.responseType==='number')return 4;
  if(q.responseType==='multi')return ['Website','Email','Online marketplace'];
  if(q.responseType==='single')return 'Yes';
  // Add some variation so chart values are derived from answers rather than static numbers.
  const maturity=Math.max(1,Math.min(5,Math.round(target[q.domain]+(i%5-2)*.45+(type==='detailed'?.08:0))));
  const selected=q.reverseScored?6-maturity:maturity;
  if(q.responseType==='yes_no_partial')return maturity<=2?'No':maturity===3?'Partially':'Yes';
  return resolveChoices(q)[selected-1];
}
export function makeDemoRecord(type:AssessmentType):AssessmentRecord{
  const stamp='2026-10-08T12:00:00.000Z';
  const record:AssessmentRecord={id:`demo-riverbend-${type}`,type,company:{...company,assessmentType:type},
    questionBankVersion:QUESTION_BANK_VERSION,questionSnapshot:assessmentQuestions.map(q=>({...q})),
    createdAt:stamp,updatedAt:stamp,submittedAt:stamp,stage:'submitted',
    emailStatus:'not_sent',isDemo:true,answers:{}};
  record.questionSnapshot.filter(q=>type==='quick'?q.quickAssessment:q.detailedAssessment).forEach((q,i)=>{
    const answer:Answer={value:demoResponse(type,q,i),updatedAt:stamp};
    if(type==='detailed'){
      if(i%7===1)answer.comment=q.domain==='finance'?'Forecasts are usually revised after month end.':'The practice exists but is not consistently documented.';
      answer.evidence=i%3===0?'documented':i%3===1?'described':'none';
    }
    record.answers[q.id]=answer;
  });
  return record;
}
