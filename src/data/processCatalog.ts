import {DOMAIN_KEYS,DOMAIN_LABELS,type AssessmentDomainOption,type ProcessOption,type ProcessTypeOption,type AssessmentQuestion} from '../types/assessment';
import {assessmentDomainDisplayLabel} from '../services/assessmentDomainDisplay';

export const DEFAULT_DOMAINS:AssessmentDomainOption[]=DOMAIN_KEYS.map((id,position)=>({id,label:assessmentDomainDisplayLabel(id,DOMAIN_LABELS[id]),position,active:true,description:({legal:'Licensing, contracts, policy and regulatory obligations.',finance:'Cash flow, financial reporting and internal controls.',operations:'Delivery, quality, customers and operational effectiveness.',hr:'Recruitment, people development and workplace practices.',technology:'Systems, information security and digital capabilities.'} as Record<string,string>)[id]}));
export const DEFAULT_PROCESS_TYPES:ProcessTypeOption[]=[
  {id:'operational',name:'Operational (Core)',description:'Work that delivers value to customers and generates revenue.'},
  {id:'support',name:'Support',description:'Functions that enable the organization to operate effectively.'},
  {id:'management',name:'Management',description:'Practices that direct, measure and govern the organization.'}
];
export const DEFAULT_PROCESSES:ProcessOption[]=[
  {id:'service-delivery',type_id:'operational',parent_id:null,name:'Product Manufacturing / Service Delivery',description:'Activities involved in producing goods or delivering a service to customers.',example:'A consulting team follows a defined process from kickoff to final delivery.'},
  {id:'order-to-cash',type_id:'operational',parent_id:null,name:'Order-to-Cash',description:'From accepting a customer order through invoicing, payment collection and recording revenue.',example:'Confirm order → deliver service → send invoice → receive payment.'},
  {id:'sales-marketing',type_id:'operational',parent_id:null,name:'Sales and Marketing',description:'Attracting prospects, qualifying leads and building lasting customer relationships.',example:'Generate leads → qualify → propose → sign the contract.'},
  {id:'human-resources',type_id:'support',parent_id:null,name:'Human Resources',description:'Recruitment, onboarding, development, reviews and workforce administration.',example:'Hire an employee and complete a standard onboarding checklist.'},
  {id:'information-technology',type_id:'support',parent_id:null,name:'Information Technology (IT)',description:'Managing business systems, access, infrastructure, security and technical support.',example:'Create new starter accounts and remove access promptly when an employee leaves.'},
  {id:'finance-accounting',type_id:'support',parent_id:null,name:'Finance and Accounting',description:'Budgeting, bookkeeping, internal financial controls and reporting.',example:'Reconcile bank accounts and review financial statements each month.'},
  {id:'strategic-planning',type_id:'management',parent_id:null,name:'Strategic Planning',description:'Setting business direction, objectives, priorities and resource allocation.',example:'Establish yearly goals and review progress every quarter.'},
  {id:'performance-management',type_id:'management',parent_id:null,name:'Performance Management',description:'Tracking performance against targets and following through on improvement plans.',example:'Review team KPIs and corrective actions each month.'},
  {id:'compliance-auditing',type_id:'management',parent_id:null,name:'Compliance and Auditing',description:'Identifying legal obligations, testing controls and documenting corrective actions.',example:'Complete a compliance review and log actions with accountable owners.'}
];
export const DEFAULT_PROCESS_BY_DOMAIN:Record<string,string>={legal:'compliance-auditing',finance:'finance-accounting',operations:'service-delivery',hr:'human-resources',technology:'information-technology'};
/** Existing unclassified questions receive a transparent provisional category, never a claim of verified mapping. */
export function provisionalClassification(q:AssessmentQuestion):AssessmentQuestion{
  if(q.processCategoryId||q.processTypeId)return q;
  const category=DEFAULT_PROCESSES.find(p=>p.id===DEFAULT_PROCESS_BY_DOMAIN[q.domain]);
  return {...q,processTypeId:category?.type_id,processCategoryId:category?.id,classificationNeedsReview:true};
}
export function processContext(q:AssessmentQuestion,types:ProcessTypeOption[],processes:ProcessOption[]){
  const process=processes.find(p=>p.id===q.processCategoryId);
  const sub=processes.find(p=>p.id===q.subprocessId&&p.parent_id===process?.id);
  const type=types.find(t=>t.id===q.processTypeId)||types.find(t=>t.id===process?.type_id);
  return {type,process,sub,description:q.processDescription||sub?.description||process?.description||'',example:q.processExample||sub?.example||process?.example||''};
}
