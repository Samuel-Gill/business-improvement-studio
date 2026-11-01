import {z} from 'zod';
import {assessmentQuestions, QUESTION_BANK_VERSION} from '../data/assessmentQuestions';
import {provisionalClassification} from '../data/processCatalog';
import {selectScopedQuestions,type AssessmentQuestionLimits,type AssessmentQuestionIds} from './assessmentQuestionLimits';
import type {Answers,AssessmentQuestion,AssessmentRecord,AssessmentType,CompanyInfo,QuestionOverride} from '../types/assessment';
export const companySchema = z.object({
  organizationName:z.string().trim().min(2,'Enter your organization name').max(120),
  industry:z.string().min(1,'Select an industry'), organizationSize:z.string().optional(),
  numberOfLocations:z.number().int().min(1,'Enter at least one location').max(1000000).optional(),
  contactPerson:z.string().trim().min(2,'Enter your name').max(100), contactEmail:z.email('Enter a valid email address'),
  assessmentType:z.enum(['quick','detailed']), consent:z.boolean().refine(Boolean,'Consent is required to submit the assessment'),
  // Optional here to keep older assessment snapshots valid and readable.
  firstName:z.string().max(70).optional(), lastName:z.string().max(70).optional(),
  businessPhone:z.string().max(35).optional(), mobilePhone:z.string().max(35).optional(),
  city:z.string().max(90).optional(), state:z.string().max(90).optional(), zipCode:z.string().max(20).optional(),
  // Permissive here for backwards compatibility; the editable profile validates its format.
  ein:z.string().max(10).optional(),
  contactPhone:z.string().max(35).optional(), website:z.union([z.url(),z.literal('')]).optional(),
  countryState:z.string().max(90).optional(), revenueRange:z.string().optional(),
  yearsInBusiness:z.number().min(0).max(300).optional(), employees:z.number().int().min(0).max(100000000).optional(),
  mainChallenges:z.string().max(1200).optional(), assessmentReason:z.string().max(1200).optional()
});
export function validateQuestionBank(bank:AssessmentQuestion[],allowScopedConditionalSources=false):string[]{
  const errors:string[]=[]; const seen=new Set<string>();
  for(const q of bank){
    if(!q.id || seen.has(q.id))errors.push(`Missing/duplicate question ID: ${q.id}`);seen.add(q.id);
    if(!q.question.trim())errors.push(`${q.id}: question cannot be blank`);
    if(q.weight<=0||q.weight>10||!Number.isFinite(q.weight))errors.push(`${q.id}: invalid weight`);
    if((q.responseType==='single'||q.responseType==='multi')&&!q.options?.length)errors.push(`${q.id}: missing options`);
    if(q.responseType==='single'&&q.scoringRule!=='informational'&&q.options?.some(option=>{const score=q.optionScores?.[option];return typeof score!=='number'||!Number.isFinite(score)||score<1||score>5;}))errors.push(`${q.id}: scored single-choice answers require a 1–5 score for each option`);
    if(q.reverseScored && !['likelihood','agreement','maturity','yes_no_partial'].includes(q.responseType))errors.push(`${q.id}: reverse score not supported for type`);
    if(!allowScopedConditionalSources&&q.conditionalRules?.some(rule=>!bank.some(x=>x.id===rule.questionId)))errors.push(`${q.id}: unknown conditional source`);
    if(q.conditionalRules?.some(rule=>rule.questionId===q.id))errors.push(`${q.id}: self-referential condition`);
    if(!q.quickAssessment&&!q.detailedAssessment)errors.push(`${q.id}: not included in any assessment`);
  }
  return errors;
}
export function createQuestionSnapshot(overrides:Record<string,QuestionOverride>={}):AssessmentQuestion[]{
  return assessmentQuestions.map(q=>({...provisionalClassification(q),...(overrides[q.id]||{}), conditionalRules:q.conditionalRules?[...q.conditionalRules]:undefined}));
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
  return record.questionSnapshot.filter(q=> (!record.selectedDomains||record.selectedDomains.includes(q.domain)) && (record.type==='quick'?q.quickAssessment:q.detailedAssessment) && isQuestionVisible(q,record.answers));
}
export function isAnswered(answers:Answers,questionId:string):boolean{
  const v=answers[questionId]?.value;
  return !(v===undefined||v===null||(typeof v==='string'&&!v.trim())||(typeof v==='number'&&!Number.isFinite(v))||(Array.isArray(v)&&!v.some(value=>value.trim())));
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
export function createAssessment(company:CompanyInfo,type:AssessmentType,overrides:Record<string,QuestionOverride>={},bank?:AssessmentQuestion[],selectedDomains?:string[],domainNames?:Record<string,string>,questionLimits?:AssessmentQuestionLimits,explicitQuestionIds?:AssessmentQuestionIds):AssessmentRecord{
  const now=new Date().toISOString();
  const snapshot=(bank?bank.map(q=>({...provisionalClassification(q),conditionalRules:q.conditionalRules?[...q.conditionalRules]:undefined})):createQuestionSnapshot(overrides))
    .filter(q=>(!selectedDomains||selectedDomains.includes(q.domain))&&(type==='quick'?q.quickAssessment:q.detailedAssessment));
  // Cloud client business assessments can have administrator-configured per-domain limits.
  // Local/legacy factories retain their existing selection behavior.
  const selectedSnapshot=type==='detailed'&&selectedDomains&&questionLimits
    ?selectScopedQuestions(snapshot,selectedDomains,questionLimits,explicitQuestionIds||{})
    :snapshot;
  if(selectedDomains&&(!selectedDomains.length||!selectedSnapshot.length))throw new Error('The assigned assessment areas have no applicable questions. Ask your consultant to update your assessment configuration.');
  // EIN is profile-only: never copy a business tax ID into assessment records,
  // report JSON snapshots or their eventual exports.
  const assessmentCompany={...company,assessmentType:type};
  delete assessmentCompany.ein;
  return {id:crypto.randomUUID(), selectedDomains:selectedDomains?[...selectedDomains]:undefined, domainNames:domainNames?{...domainNames}:undefined, company:assessmentCompany,type,answers:{},
    questionBankVersion:bank?`cloud-${new Date().toISOString()}`:questionBankLabel(overrides),questionSnapshot:selectedSnapshot,
    createdAt:now,updatedAt:now,stage:'draft',reviewStatus:'pending',emailStatus:'not_sent'};
}
export function upgradeAssessment(source:AssessmentRecord,bank?:AssessmentQuestion[],selectedDomains?:string[],domainNames?:Record<string,string>):AssessmentRecord{
  const upgraded=createAssessment({...source.company,assessmentType:'detailed'},'detailed',{},bank,selectedDomains||source.selectedDomains,domainNames||source.domainNames);
  // Local upgrades retain the user's existing question overrides; cloud upgrades use the current published bank.
  if(!bank){const prior=new Map(source.questionSnapshot.map(q=>[q.id,q]));
    upgraded.questionSnapshot=upgraded.questionSnapshot.map(q=>prior.get(q.id)||q);}
  const compatibleIds=new Set(upgraded.questionSnapshot.map(q=>q.id));
  const answers=Object.fromEntries(Object.entries(source.answers).filter(([id])=>compatibleIds.has(id))) as Answers;
  return {...upgraded,parentId:source.id,answers};
}
/** All new product entry points use the full question set. Legacy factories remain for historical records/tests. */
export function createBusinessAssessment(company:CompanyInfo,overrides:Record<string,QuestionOverride>={},bank?:AssessmentQuestion[],selectedDomains?:string[],domainNames?:Record<string,string>,questionLimits?:AssessmentQuestionLimits,explicitQuestionIds?:AssessmentQuestionIds):AssessmentRecord{
  return createAssessment(company,'detailed',overrides,bank,selectedDomains,domainNames,questionLimits,explicitQuestionIds);
}
export function safeFileName(s:string):string{return s.replace(/[^a-z0-9_-]/gi,'-').replace(/-+/g,'-').slice(0,60)||'assessment';}
