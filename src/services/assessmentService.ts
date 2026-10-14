import {z} from 'zod';
import {assessmentQuestions, QUESTION_BANK_VERSION} from '../data/assessmentQuestions';
import type {Answers,AssessmentQuestion,AssessmentRecord,AssessmentType,CompanyInfo,QuestionOverride} from '../types/assessment';
export const companySchema = z.object({
  organizationName:z.string().trim().min(2,'Enter your organization name').max(120),
  industry:z.string().min(1,'Select an industry'), organizationSize:z.string().optional(),
  numberOfLocations:z.number().int().min(1,'Enter at least one location').max(1000000).optional(),
  contactPerson:z.string().trim().min(2,'Enter your name').max(100), contactEmail:z.email('Enter a valid email address'),
  assessmentType:z.enum(['quick','detailed']), consent:z.boolean().refine(Boolean,'Consent is required to submit the assessment'),
  contactPhone:z.string().max(35).optional(), website:z.union([z.url(),z.literal('')]).optional(),
  countryState:z.string().max(90).optional(), revenueRange:z.string().optional(),
  yearsInBusiness:z.number().min(0).max(300).optional(), employees:z.number().int().min(0).max(100000000).optional(),
  mainChallenges:z.string().max(1200).optional(), assessmentReason:z.string().max(1200).optional()
});
export function validateQuestionBank(bank:AssessmentQuestion[]):string[]{
  const errors:string[]=[]; const seen=new Set<string>();
  for(const q of bank){
    if(!q.id || seen.has(q.id))errors.push(`Missing/duplicate question ID: ${q.id}`);seen.add(q.id);
    if(!q.question.trim())errors.push(`${q.id}: question cannot be blank`);
    if(q.weight<=0||q.weight>10||!Number.isFinite(q.weight))errors.push(`${q.id}: invalid weight`);
    if((q.responseType==='single'||q.responseType==='multi')&&!q.options?.length)errors.push(`${q.id}: missing options`);
    if(q.reverseScored && !['likelihood','agreement','maturity','yes_no_partial'].includes(q.responseType))errors.push(`${q.id}: reverse score not supported for type`);
    if(q.conditionalRules?.some(rule=>!bank.some(x=>x.id===rule.questionId)))errors.push(`${q.id}: unknown conditional source`);
    if(q.conditionalRules?.some(rule=>rule.questionId===q.id))errors.push(`${q.id}: self-referential condition`);
    if(!q.quickAssessment&&!q.detailedAssessment)errors.push(`${q.id}: not included in any assessment`);
  }
  return errors;
}
export function createQuestionSnapshot(overrides:Record<string,QuestionOverride>={}):AssessmentQuestion[]{
  return assessmentQuestions.map(q=>({...q,...(overrides[q.id]||{}), conditionalRules:q.conditionalRules?[...q.conditionalRules]:undefined}));
}
export function isQuestionVisible(q:AssessmentQuestion,answers:Answers):boolean{
  return !q.conditionalRules?.length || q.conditionalRules.every(rule=>{
    const value=answers[rule.questionId]?.value;
    if(value===undefined||value===null||value==='unknown'||value==='not_applicable')return false;
    switch(rule.operator){case 'equals':return value===rule.value;
      case 'notEquals':return value!==rule.value;
      case 'includes':return Array.isArray(value)&&value.includes(rule.value);}
  });
}
export function getQuestions(record:AssessmentRecord):AssessmentQuestion[]{
  return record.questionSnapshot.filter(q=> (record.type==='quick'?q.quickAssessment:q.detailedAssessment) && isQuestionVisible(q,record.answers));
}
export function isAnswered(answers:Answers,questionId:string):boolean{
  const v=answers[questionId]?.value;
  return !(v===undefined||v===null||v===''||(Array.isArray(v)&&!v.length));
}
export function getMissingRequired(record:AssessmentRecord):AssessmentQuestion[]{
  return getQuestions(record).filter(q=>q.required&&!isAnswered(record.answers,q.id));
}
export function questionBankLabel(overrides:Record<string,QuestionOverride>={}):string{
  const serialized=JSON.stringify(Object.entries(overrides).sort(([a],[b])=>a.localeCompare(b)));
  if(serialized==='[]')return QUESTION_BANK_VERSION;
  let h=2166136261;for(let i=0;i<serialized.length;i++){h^=serialized.charCodeAt(i);h=Math.imul(h,16777619);}
  return `${QUESTION_BANK_VERSION}+local.${(h>>>0).toString(36)}`;
}
export function createAssessment(company:CompanyInfo,type:AssessmentType,overrides:Record<string,QuestionOverride>={},bank?:AssessmentQuestion[]):AssessmentRecord{
  const now=new Date().toISOString();
  return {id:crypto.randomUUID(), company:{...company,assessmentType:type},type,answers:{},
    questionBankVersion:bank?`cloud-${new Date().toISOString()}`:questionBankLabel(overrides),questionSnapshot:bank?bank.map(q=>({...q,conditionalRules:q.conditionalRules?[...q.conditionalRules]:undefined})):createQuestionSnapshot(overrides),
    createdAt:now,updatedAt:now,stage:'draft',reviewStatus:'pending',emailStatus:'not_sent'};
}
export function upgradeAssessment(source:AssessmentRecord):AssessmentRecord{
  const now=new Date().toISOString();
  return {...source,id:crypto.randomUUID(),type:'detailed',company:{...source.company,assessmentType:'detailed'},
    parentId:source.id,createdAt:now,updatedAt:now,submittedAt:undefined,stage:'draft',reviewStatus:'pending',
    emailStatus:'not_sent',emailError:undefined,deliveryId:undefined, isDemo:false,
    answers:JSON.parse(JSON.stringify(source.answers)) as Answers};
}
export function safeFileName(s:string):string{return s.replace(/[^a-z0-9_-]/gi,'-').replace(/-+/g,'-').slice(0,60)||'assessment';}
