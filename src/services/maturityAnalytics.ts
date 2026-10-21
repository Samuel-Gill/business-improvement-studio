import {getQuestions} from './assessmentService';
import {analyzeAssessment,roundScore} from './scoringService';
import {DOMAIN_LABELS,type AssessmentQuestion,type AssessmentRecord} from '../types/assessment';
import type {MaturityAssessment,MaturityFilters,MaturityGroup,MaturityMetric,OrganizationMaturity} from '../types/maturity';

export const UNCLASSIFIED='__unclassified__';
export type QuestionDimension='domain'|'domainElement'|'processCategory'|'changeElement'|'subprocess'|'dataObject';
export function dimensionValue(question:AssessmentQuestion,dimension:QuestionDimension):string{
  switch(dimension){
    case 'domain':return question.domain;
    case 'domainElement':return question.domainElementId|| (question.domainElementName?`name:${question.domainElementName}`:UNCLASSIFIED);
    case 'processCategory':return question.processCategoryId||(question.processCategoryName?`name:${question.processCategoryName}`:UNCLASSIFIED);
    case 'changeElement':return question.transformationElementId||(question.transformationElementName?`name:${question.transformationElementName}`:UNCLASSIFIED);
    case 'subprocess':return question.subprocessId||(question.subprocessName?`name:${question.subprocessName}`:UNCLASSIFIED);
    case 'dataObject':return question.dataObjectId||(question.dataObjectName?`name:${question.dataObjectName}`:UNCLASSIFIED);
  }
}
export function dimensionLabel(question:AssessmentQuestion,dimension:QuestionDimension,record:AssessmentRecord):string{
  const key=dimensionValue(question,dimension);if(key===UNCLASSIFIED)return 'Unclassified';
  switch(dimension){
    case 'domain':return record.domainNames?.[question.domain]||DOMAIN_LABELS[question.domain]||question.domain;
    case 'domainElement':return question.domainElementName||question.domainElementId||'Unclassified';
    // The imported HR function was explicitly frozen as subcategory by that migration.
    // Other legacy category IDs are shown as IDs when no historical label was captured.
    case 'processCategory':return question.processCategoryName||(question.importBatch==='tsg-hr-business-process-20261020'?question.subcategory:undefined)||question.processCategoryId||'Unclassified';
    case 'changeElement':return question.transformationElementName||question.transformationElementId||'Unclassified';
    case 'subprocess':return question.subprocessName||question.subprocessId||'Unclassified';
    case 'dataObject':return question.dataObjectName||question.dataObjectId||'Unclassified';
  }
}
export function questionMatches(question:AssessmentQuestion,filters:MaturityFilters):boolean{
  return (['domain','domainElement','processCategory','changeElement','subprocess','dataObject'] as const).every(dimension=>!filters[dimension]||dimensionValue(question,dimension)===filters[dimension]);
}
const submittedDate=(entry:MaturityAssessment)=>entry.record.submittedAt||entry.record.updatedAt||entry.record.createdAt;
function metadataMatches(entry:MaturityAssessment,filters:MaturityFilters){
  const date=submittedDate(entry).slice(0,10);
  return entry.record.stage==='submitted'&&!entry.record.isDemo&&
    (!filters.organization||entry.ownerId===filters.organization)&&(!filters.industry||entry.record.company.industry===filters.industry)&&
    (!filters.accountStatus||(filters.accountStatus==='active')===entry.accountActive)&&
    (!filters.releaseStatus||entry.record.reviewStatus===filters.releaseStatus)&&
    (!filters.from||date>=filters.from)&&(!filters.to||date<=filters.to);
}
export function latestByOrganization(entries:MaturityAssessment[]):MaturityAssessment[]{
  const latest=new Map<string,MaturityAssessment>();
  for(const entry of entries){const previous=latest.get(entry.ownerId);
    if(!previous||submittedDate(entry)>submittedDate(previous)||(submittedDate(entry)===submittedDate(previous)&&entry.id>previous.id))latest.set(entry.ownerId,entry);
  }
  return [...latest.values()];
}
function narrow(entry:MaturityAssessment,predicate:(q:AssessmentQuestion)=>boolean):MaturityAssessment{
  return {...entry,record:{...entry.record,questionSnapshot:getQuestions(entry.record).filter(predicate)}};
}
const mean=(values:number[])=>values.length?roundScore(values.reduce((sum,value)=>sum+value,0)/values.length):null;
/** Existing question/domain weighting within each assessment, then equal weight per organization. */
export function maturityMetric(entries:MaturityAssessment[]):MaturityMetric{
  const byOwner=new Map<string,number[]>();let scored=0,available=0;
  for(const entry of entries){
    const result=analyzeAssessment(entry.record);scored+=result.scoredCount;available+=result.total;
    if(result.overall!==null)byOwner.set(entry.ownerId,[...(byOwner.get(entry.ownerId)||[]),result.overall]);
  }
  const values=[...byOwner.values()].map(scores=>mean(scores) as number);
  return {score:mean(values),scored,available,coverage:available?Math.round(scored/available*100):0,organizations:new Set(entries.map(entry=>entry.ownerId)).size,assessments:entries.length};
}
export function groupMaturity(entries:MaturityAssessment[],dimension:QuestionDimension):MaturityGroup[]{
  const groups=new Map<string,{label:string;entries:MaturityAssessment[]}>();
  for(const entry of entries){
    const questions=getQuestions(entry.record);const ids=[...new Set(questions.map(q=>dimensionValue(q,dimension)))];
    for(const id of ids){
      const matched=questions.filter(q=>dimensionValue(q,dimension)===id);
      const group=groups.get(id)||{label:dimensionLabel(matched[0],dimension,entry.record),entries:[]};
      group.entries.push({...entry,record:{...entry.record,questionSnapshot:matched}});groups.set(id,group);
    }
  }
  return [...groups].map(([id,group])=>({id,label:group.label,...maturityMetric(group.entries)})).sort((a,b)=>a.label.localeCompare(b.label));
}
function canonical(value:unknown):unknown{
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>[key,canonical(item)]));
  return value;
}
/** Compare actual frozen questionnaires; cloud bank version strings are creation timestamps, not bank revisions. */
export function questionnaireSignature(record:AssessmentRecord):string{
  return JSON.stringify(canonical({type:record.type,questions:getQuestions(record).map(question=>({
    id:question.id,domain:question.domain,question:question.question,responseType:question.responseType,options:question.options,
    optionScores:question.optionScores,weight:question.weight,reverseScored:question.reverseScored||false,scoringRule:question.scoringRule||'standard',
    domainElement:dimensionValue(question,'domainElement'),changeElement:dimensionValue(question,'changeElement'),
    processCategory:dimensionValue(question,'processCategory'),subprocess:dimensionValue(question,'subprocess'),dataObject:dimensionValue(question,'dataObject')
  })).sort((a,b)=>a.id.localeCompare(b.id))}));
}
export function buildMaturityInsights(source:MaturityAssessment[],filters:MaturityFilters){
  const history=source.filter(entry=>metadataMatches(entry,filters));
  // Latest is selected BEFORE question filters. An older HR survey never substitutes for a newer Finance survey.
  const selected=filters.mode==='latest'?latestByOrganization(history):history;
  const relevant=selected.map(entry=>narrow(entry,q=>questionMatches(q,filters))).filter(entry=>getQuestions(entry.record).length>0);
  const matchingHistory=history.map(entry=>narrow(entry,q=>questionMatches(q,filters))).filter(entry=>getQuestions(entry.record).length>0);
  const byOwner=new Map<string,MaturityAssessment[]>();
  for(const entry of relevant)byOwner.set(entry.ownerId,[...(byOwner.get(entry.ownerId)||[]),entry]);
  const organizations:OrganizationMaturity[]=[...byOwner].map(([id,entries])=>{
    const latest=latestByOrganization(entries)[0];
    return {id,label:latest.record.company.organizationName||'Unnamed organization',industry:latest.record.company.industry||'Unspecified',active:latest.accountActive,
      assessmentIds:entries.map(entry=>entry.id),scopeLabels:[...new Set(entries.flatMap(entry=>getQuestions(entry.record).map(q=>dimensionLabel(q,'domain',entry.record))))],
      questionnaireCount:new Set(entries.map(entry=>questionnaireSignature(entry.record))).size,...maturityMetric(entries)};
  });
  const domains=groupMaturity(relevant,'domain'),scoredDomains=domains.filter((group):group is MaturityGroup&{score:number}=>group.score!==null).sort((a,b)=>a.score-b.score);
  const periods=new Map<string,MaturityAssessment[]>();
  for(const entry of matchingHistory){
    const date=submittedDate(entry);if(!/^\d{4}-\d{2}/.test(date))continue;
    const key=filters.period==='quarter'?`${date.slice(0,4)} Q${Math.floor((Number(date.slice(5,7))-1)/3)+1}`:date.slice(0,7);
    periods.set(key,[...(periods.get(key)||[]),entry]);
  }
  const trend=[...periods].sort(([a],[b])=>a.localeCompare(b)).map(([period,entries])=>({period,...maturityMetric(entries)}));
  const individualTrend=matchingHistory.filter(entry=>!filters.organization||entry.ownerId===filters.organization).sort((a,b)=>submittedDate(a).localeCompare(submittedDate(b))||a.id.localeCompare(b.id))
    .map(entry=>({id:entry.id,period:submittedDate(entry).slice(0,10),...maturityMetric([entry])}));
  return {metric:maturityMetric(relevant),organizations,domains,changes:groupMaturity(relevant,'changeElement'),processes:groupMaturity(relevant,'processCategory'),
    domainElements:groupMaturity(relevant,'domainElement'),subprocesses:groupMaturity(relevant,'subprocess'),dataObjects:groupMaturity(relevant,'dataObject'),
    weakest:scoredDomains[0]||null,strongest:scoredDomains.at(-1)||null,
    attention:organizations.filter(org=>org.score!==null&&org.score<3.4).length,
    questionnaireCount:new Set(relevant.map(entry=>questionnaireSignature(entry.record))).size,
    history:matchingHistory,selected:relevant,trend,individualTrend};
}
export function maturityFilterOptions(source:MaturityAssessment[],domain=''){
  const dimensions:Record<QuestionDimension,Map<string,string>>={domain:new Map(),domainElement:new Map(),processCategory:new Map(),changeElement:new Map(),subprocess:new Map(),dataObject:new Map()};
  for(const entry of source){
    if(entry.record.stage!=='submitted'||entry.record.isDemo)continue;
    for(const question of getQuestions(entry.record))for(const dimension of Object.keys(dimensions) as QuestionDimension[]){
      if(domain&&question.domain!==domain&&dimension!=='domain')continue;
      dimensions[dimension].set(dimensionValue(question,dimension),dimensionLabel(question,dimension,entry.record));
    }
  }
  return Object.fromEntries(Object.entries(dimensions).map(([key,values])=>[key,[...values].map(([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label))])) as Record<QuestionDimension,{id:string;label:string}[]>;
}
