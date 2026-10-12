import type {AssessmentQuestion,Domain,ResponseType} from '../types/assessment';

/** QUESTION BANK: version changes when released defaults materially change. Existing assessments keep a snapshot. */
export const QUESTION_BANK_VERSION = '1.0.0';
type PartialQuestion = Partial<Omit<AssessmentQuestion,'id'|'domain'|'question'|'subcategory'>>;
function create(domain:Domain, rows:Array<[string,string,string,string,PartialQuestion?]>):AssessmentQuestion[]{
  return rows.map(([id,subcategory,question,tag,extra])=>{
    // IDs are explicit and immutable. Reordering a row never changes its identity or default Quick selection.
    const highPriority=Number(id.split('-')[1])<=5;
    return {id, domain, subcategory, question, responseType:'maturity' as ResponseType,
      weight:1, quickAssessment:highPriority, detailedAssessment:true,
      required:highPriority, allowComments:true, notApplicableAllowed:true,
      scoringRule:'standard', recommendationTags:[tag], ...extra};
  });
}
/** EDITING GUIDE:
 * Change a question's wording or scoring here, not in JSX. Every tuple starts with its stable
 * ID, e.g. 'FIN-01'. You can reorder rows freely; never change or reuse a released ID.
 * Add new questions with unique IDs that have never been used before.
 * Quick inclusion = quickAssessment:true; detailed inclusion = detailedAssessment:true.
 * Set weight > 0 (up to 10). Set reverseScored:true for negative likelihood wording.
 * Use scoringRule:'informational' for unscored numeric/date/categorical questions.
 * Increment QUESTION_BANK_VERSION for a published revision. All historical records keep snapshots.
 * Display ordering follows row order; existing IDs must never be reassigned to different questions.
 */
export const assessmentQuestions:AssessmentQuestion[] = [
  ...create('legal',[
    ['LEG-01','Registration & licensing','How consistently are required registrations, licenses and renewal dates tracked for your jurisdiction?','compliance', {responseType:'maturity',weight:1.4}],
    ['LEG-02','Contracts','How consistently are material contracts reviewed and approved before signing?','contracts',{responseType:'maturity',weight:1.4}],
    ['LEG-03','Regulatory monitoring','We identify and track laws and regulations relevant to our industry and locations.','compliance',{responseType:'agreement',weight:1.4}],
    ['LEG-04','Policies & governance','How consistently are key business policies documented and communicated to staff?','policy'],
    ['LEG-05','Risk & continuity','How consistently are major legal and regulatory risks reviewed by accountable leaders?','risk',{responseType:'maturity',weight:1.3}],
    ['LEG-06','Registration & licensing','Are compliance responsibilities and renewal owners assigned for each required permit?','compliance',{responseType:'yes_no_partial'}],
    ['LEG-07','Contracts','How consistently does the business maintain a searchable record of signed contracts and obligations?','contracts'],
    ['LEG-08','Contracts','How consistently are contracts checked for deadlines, notices and renewal clauses?','contracts'],
    ['LEG-09','Policies & governance','How often are internal policies formally reviewed and updated?','policy',{responseType:'maturity'}],
    ['LEG-10','Risk & continuity','How likely is the business to miss a required compliance deadline because responsibilities are unclear?','compliance',{responseType:'likelihood',reverseScored:true,weight:1.3}],
    ['LEG-11','Risk & continuity','How consistently is insurance coverage reviewed against current activities and exposures?','insurance'],
    ['LEG-12','Policies & governance','Are material conflicts of interest declared and assessed through a documented process?','policy',{responseType:'yes_no_partial'}],
    ['LEG-13','Regulatory monitoring','How consistently are regulatory changes communicated to the employees affected?','compliance'],
    ['LEG-14','Risk & continuity','When an incident occurs, how consistently is there a documented escalation and response process?','risk'],
    ['LEG-15','Risk & continuity','When did the organization last complete a documented risk review?','risk',{responseType:'date',scoringRule:'informational',required:false}]
  ]),
  ...create('finance',[
    ['FIN-01','Cash flow & liquidity','How consistently does the organization update and review its short-term cash flow forecast?','cashflow',{weight:1.5}],
    ['FIN-02','Financial reporting','Monthly financial results are available in time to support management decisions.','reporting',{responseType:'agreement',weight:1.4}],
    ['FIN-03','Budgeting & planning','How consistently are actual results compared with a budget or forecast?','budget',{weight:1.3}],
    ['FIN-04','Profitability','How well can leaders identify which products, projects or services generate profit?','profit',{weight:1.3}],
    ['FIN-05','Controls & receivables','How consistently are overdue invoices reviewed and followed up?','receivables',{weight:1.3}],
    ['FIN-06','Controls & receivables','Are payment approvals separate from payment preparation, where staffing permits?','controls',{responseType:'yes_no_partial'}],
    ['FIN-07','Controls & receivables','How consistently are bank balances reconciled against accounting records?','controls'],
    ['FIN-08','Budgeting & planning','How consistently are revenue and cost assumptions reviewed when business conditions change?','budget'],
    ['FIN-09','Cash flow & liquidity','How often does the organization assess whether it can meet upcoming obligations?','cashflow'],
    ['FIN-10','Financial reporting','Do executives receive a financial dashboard with trends and key ratios?','reporting',{responseType:'yes_no_partial'}],
    ['FIN-11','Profitability','How consistently are price changes evaluated against cost and margin data?','profit'],
    ['FIN-12','Controls & receivables','How likely are invoice errors or missing approvals to delay collections?','receivables',{responseType:'likelihood',reverseScored:true}],
    ['FIN-13','Financial reporting','What was approximate annual revenue last fiscal year (optional, in local currency)?','reporting',{responseType:'currency',scoringRule:'informational',required:false,notApplicableAllowed:false}],
    ['FIN-14','Controls & receivables','What percentage of receivables is more than 60 days past due (if known)?','receivables',{responseType:'percentage',scoringRule:'informational',required:false}],
    ['FIN-15','Cash flow & liquidity','How many weeks does the current cash flow projection cover?','cashflow',{responseType:'number',scoringRule:'informational',required:false}]
  ]),
  ...create('operations',[
    ['OPE-01','Process ownership','How consistently are the most important operational workflows documented and current?','process',{weight:1.4}],
    ['OPE-02','Performance management','How consistently does the team measure delivery times, quality and productivity?','performance',{weight:1.3}],
    ['OPE-03','Quality & customer','How consistently are recurring customer complaints analyzed to prevent repeat issues?','quality',{weight:1.3}],
    ['OPE-04','Capacity & bottlenecks','How likely are customer deliveries to be delayed by unclear responsibilities or handoffs?','handoffs',{responseType:'likelihood',reverseScored:true,weight:1.3}],
    ['OPE-05','Supplier management','How consistently are important suppliers evaluated for cost, delivery and reliability?','suppliers'],
    ['OPE-06','Process ownership','How consistently is a named owner accountable for each critical process?','process'],
    ['OPE-07','Capacity & bottlenecks','How consistently is available capacity reviewed against demand before accepting commitments?','handoffs'],
    ['OPE-08','Quality & customer','Do teams use a structured root-cause approach when material errors occur?','quality',{responseType:'yes_no_partial'}],
    ['OPE-09','Performance management','How consistently are operational targets reviewed with teams and corrective actions tracked?','performance'],
    ['OPE-10','Supplier management','How consistently is supplier concentration or disruption risk assessed?','suppliers'],
    ['OPE-11','Capacity & bottlenecks','How likely are rework and repeated approvals to create avoidable delays?','handoffs',{responseType:'likelihood',reverseScored:true}],
    ['OPE-12','Inventory & materials','Does the organization routinely hold inventory or physical goods?','inventory',{responseType:'single',options:['Yes','No'],scoringRule:'informational',required:false,notApplicableAllowed:false}],
    ['OPE-13','Inventory & materials','How consistently are inventory counts reconciled to stock records?','inventory',{conditionalRules:[{questionId:'OPE-12',operator:'equals',value:'Yes'}]}],
    ['OPE-14','Inventory & materials','How consistently are reorder points and slow-moving stock monitored?','inventory',{conditionalRules:[{questionId:'OPE-12',operator:'equals',value:'Yes'}]}],
    ['OPE-15','Performance management','What percentage of orders or services is completed on time (if known)?','performance',{responseType:'percentage',scoringRule:'informational',required:false}]
  ]),
  ...create('hr',[
    ['HR-01','Hiring & onboarding','How consistently do new hires follow a defined onboarding checklist?','onboarding',{weight:1.2}],
    ['HR-02','Performance & feedback','Employees receive clear performance expectations and regular, useful feedback.','performance_hr',{responseType:'agreement',weight:1.4}],
    ['HR-03','Learning & capability','How consistently are training needs identified and addressed for key roles?','training',{weight:1.3}],
    ['HR-04','People policies','How consistently are employee policies communicated and accessible?','peoplepolicy',{weight:1.3}],
    ['HR-05','Workforce planning','How consistently are critical positions and future staffing needs reviewed?','workforce',{weight:1.3}],
    ['HR-06','Hiring & onboarding','How consistently are role descriptions reviewed before recruiting?','onboarding'],
    ['HR-07','Hiring & onboarding','Are recruitment decisions supported by structured criteria?','onboarding',{responseType:'yes_no_partial'}],
    ['HR-08','Performance & feedback','How consistently are performance reviews documented and followed up?','performance_hr'],
    ['HR-09','Learning & capability','How consistently do managers evaluate whether training improves job performance?','training'],
    ['HR-10','People policies','How consistently are working time, leave and employment records maintained under applicable local requirements?','peoplepolicy'],
    ['HR-11','Workforce planning','How likely is the loss of one employee to interrupt a key business activity?','workforce',{responseType:'likelihood',reverseScored:true}],
    ['HR-12','Performance & feedback','How consistently does the organization use exit feedback to identify retention concerns?','retention'],
    ['HR-13','People policies','Do staff know where to raise a workplace concern confidentially?','peoplepolicy',{responseType:'yes_no_partial'}],
    ['HR-14','Workforce planning','What was the approximate voluntary staff turnover rate last year (if known)?','retention',{responseType:'percentage',scoringRule:'informational',required:false}],
    ['HR-15','Learning & capability','How consistently are employee training records kept up to date?','training']
  ]),
  ...create('technology',[
    ['TEC-01','Security & access','How consistently are user access rights reviewed and removed when staff leave?','access',{weight:1.5}],
    ['TEC-02','Data protection & recovery','How consistently are backups tested by restoring important information?','backup',{weight:1.5}],
    ['TEC-03','Technology planning','How consistently do technology purchases support defined business needs and priorities?','planning',{weight:1.2}],
    ['TEC-04','Digital workflows','How consistently are repetitive manual tasks reviewed for practical automation?','automation',{weight:1.2}],
    ['TEC-05','Security & access','How consistently do staff use multi-factor authentication for sensitive business systems?','security',{weight:1.5}],
    ['TEC-06','Security & access','How consistently are security patches applied to critical systems?','security'],
    ['TEC-07','Data protection & recovery','How consistently is there a written response plan for cyber or data incidents?','backup'],
    ['TEC-08','Data protection & recovery','How consistently are data retention and deletion practices reviewed?','data'],
    ['TEC-09','Technology planning','Is there an accountable owner for core software and IT decisions?','planning',{responseType:'yes_no_partial'}],
    ['TEC-10','Digital workflows','How consistently can staff find the current version of essential business records?','automation'],
    ['TEC-11','Security & access','How likely is unauthorized access to go unnoticed due to limited monitoring?','security',{responseType:'likelihood',reverseScored:true}],
    ['TEC-12','Data protection & recovery','How consistently are important external service providers evaluated for data risk?','data'],
    ['TEC-13','Data & analytics','How consistently are reported business metrics checked for accuracy and consistency?','data'],
    ['TEC-14','Technology planning','Which primary digital channels are used to serve customers?','planning',{responseType:'multi',options:['Website','Email','Mobile app','Online marketplace','Social media','In-person only'],scoringRule:'informational',required:false}],
    ['TEC-15','Digital workflows','How consistently do connected systems reduce duplicate data entry across departments?','automation']
  ])
];
