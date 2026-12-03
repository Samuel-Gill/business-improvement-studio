export const DOMAIN_KEYS = ['legal','finance','operations','hr','technology'] as const;
export type Domain = string;
export interface AssessmentDomainOption {id:string;label:string;description:string;position:number;active:boolean;}
export interface ProcessTypeOption {id:string;name:string;description:string;}
export interface ProcessOption {id:string;type_id:string;parent_id:string|null;name:string;description:string;example:string;}
export interface QuestionClassificationOption {
  kind:'domain_element'|'change_element'; id:string; label:string; description:string; position:number;
}
export interface AssessmentScope {owner_id:string;domain_ids:string[];updated_at?:string;}
export const DOMAIN_LABELS: Record<string,string> = {
  legal:'Legal & Compliance', finance:'Finance & Accounting', operations:'Operations & Process',
  hr:'People & Organization', technology:'Technical',
  'sales-distribution':'Sales & Distribution', 'materials-management':'Materials Management', integration:'Integration'
};
export const DOMAIN_SHORT: Record<string,string> = {
  legal:'Legal', finance:'Finance', operations:'Operations', hr:'People', technology:'Technical',
  'sales-distribution':'Sales', 'materials-management':'Materials', integration:'Integration'
};
export type AssessmentType = 'quick'|'detailed';
export type ResponseType = 'maturity'|'agreement'|'likelihood'|'yes_no_partial'|'single'|'multi'|'number'|'currency'|'percentage'|'date';
export type AnswerValue = string|string[]|number|null;
export type EvidenceLevel = 'none'|'described'|'documented'|'tested';
export interface ConditionalRule { questionId:string; operator:'equals'|'notEquals'|'includes'; value:string; }
export interface AssessmentQuestion {
  id: string; domain:Domain; subcategory:string; question:string; description?:string;
  responseType:ResponseType; options?:string[]; optionScores?: Record<string,number>;
  weight:number; reverseScored?:boolean; quickAssessment:boolean; detailedAssessment:boolean;
  required:boolean; allowComments:boolean; helpText?:string; recommendationTags?:string[];
  processTypeId?:string; processCategoryId?:string; subprocessId?:string;
  processCategoryName?:string; subprocessName?:string;
  // Optional, stable Master Data catalog association. Frozen on new assessment snapshots.
  dataObjectId?:string; dataObjectName?:string;
  // Separate reusable classifications; optional for pre-existing questions.
  // Names are stored with question snapshots so historical labels remain stable.
  domainElementId?:string; domainElementName?:string;
  transformationElementId?:string; transformationElementName?:string;
  processDescription?:string; processExample?:string; whyItMatters?:string;
  classificationNeedsReview?:boolean;
  // Metadata from an imported consulting workbook (not included in maturity scoring).
  sourceTargetRating?:number; sourceWorkbook?:string; sourceWorksheet?:string; importBatch?:string;
  sourceRecordId?:string; sourceQuestionOrigin?:string;
  scoringRule?:'standard'|'informational'; conditionalRules?:ConditionalRule[];
  notApplicableAllowed?:boolean;
}
export interface MasterDataObjectOption {
  id:string; domain_id:string; category_id:string; name:string; description:string;
}
export interface CompanyInfo {
  organizationName:string; industry:string; organizationSize?:string; numberOfLocations?:number; contactPerson:string; contactEmail:string;
  assessmentType: AssessmentType; consent:boolean;
  // Keep the original combined fields for historical assessments, PDF reports and emails.
  // New organization profiles additionally store the separated contact/address values.
  firstName?:string; lastName?:string; businessPhone?:string; mobilePhone?:string;
  city?:string; state?:string; zipCode?:string;
  // Optional US business tax identifier. Keep in the profile, not in assessment snapshots.
  ein?:string;
  contactPhone?:string; website?:string; countryState?:string; revenueRange?:string;
  yearsInBusiness?:number; employees?:number; mainChallenges?:string; assessmentReason?:string;
}
export interface Answer { value:AnswerValue; comment?:string; evidence?:EvidenceLevel; updatedAt:string; }
export type Answers = Record<string,Answer>;
export type EmailStatus = 'not_sent'|'sending'|'sent'|'failed';
export interface AssessmentRecord {
  id:string; company:CompanyInfo; type:AssessmentType; answers:Answers;
  questionBankVersion:string; questionSnapshot:AssessmentQuestion[]; selectedDomains?:string[]; domainNames?:Record<string,string>; lastQuestionId?:string;
  createdAt:string; updatedAt:string; submittedAt?:string; isDemo?:boolean;
  stage:'draft'|'submitted'; reviewStatus?:'pending'|'ready'; emailStatus: EmailStatus; deliveryId?:string; emailError?:string;
  parentId?:string; recommendationEdits?:Record<string,Partial<Recommendation>>; recommendationRevision?:number; executiveSummaryRemarks?:string; importedFromFile?:boolean;
}
export interface ScoreBand { label:'Critical'|'Developing'|'Needs Improvement'|'Established'|'Optimized'; color:string; }
export interface DomainScore {domain:Domain; score:number|null; answered:number; available:number; coverage:number; subcategories: {name:string;score:number|null}[]; }
export interface ScoreResult {
  overall:number|null; percent:number|null; classification:ScoreBand; domains:DomainScore[];
  completion:number; answered:number; unanswered:number; total:number; scoredCount:number;
  evidenceConfidence:'Limited'|'Moderate'|'Stronger'; riskDistribution:{Critical:number;High:number;Medium:number;Low:number};
  highRisk: Domain[]; strongDomains: Domain[];
}
export interface Recommendation {
  id:string; domain:Domain; issue:string; questionId:string; supportingQuestionIds:string[]; evidence:string;
  action:string; expectedOutcome:string; rootCauseHypothesis:string; impact:'High'|'Medium'|'Low';
  effort:'High'|'Medium'|'Low'; priority:'Critical'|'High'|'Medium'|'Low';
  timeframe:'0–30 days'|'31–60 days'|'61–90 days'|'Longer term';
  suggestedOwner:string; successIndicator:string; confidence:'Low'|'Moderate'|'Higher';
  score:number; status?:'Proposed'|'In progress'|'To be Reviewed'|'Completed'|'Done';
}
export interface QuestionOverride {question?:string; weight?:number; quickAssessment?:boolean; required?:boolean;}
