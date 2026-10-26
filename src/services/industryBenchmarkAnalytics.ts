import {getQuestions} from './assessmentService';
import {analyzeAssessment,roundScore} from './scoringService';
import {dimensionLabel,dimensionValue,groupMaturity,latestByOrganization,questionnaireSignature,type QuestionDimension} from './maturityAnalytics';
import {maturityMetric} from './maturityAnalytics';
import type {MaturityAssessment,MaturityMetric} from '../types/maturity';

/** Screen-share safe minimum. A peer cell is published only with 5 *scored* independent accounts. */
export const MIN_INDUSTRY_PEERS=5;
export type BenchmarkPeriod='month'|'quarter';
export interface IndustryBenchmarkFilters {
  industry:string;organization:string;domain:string;domainElement:string;processCategory:string;
  from:string;to:string;period:BenchmarkPeriod;
}
export const DEFAULT_INDUSTRY_FILTERS:IndustryBenchmarkFilters={industry:'',organization:'',domain:'',domainElement:'',processCategory:'',from:'',to:'',period:'quarter'};
export interface BenchmarkRow {
  id:string;label:string;peerScore:number|null;organizationScore:number|null;
  peerCount:number|null;peerCoverage:number|null;organizationCoverage:number|null;gap:number|null;
}
export interface BenchmarkTrend {
  period:string;peerScore:number|null;organizationScore:number|null;peerCount:number|null;
}
export interface BenchmarkMetric extends MaturityMetric {scoredOrganizations:number;questionnaires:number;}

const dateFor=(entry:MaturityAssessment)=>entry.record.submittedAt||entry.record.updatedAt||entry.record.createdAt||'';
const industryKey=(industry:string|undefined)=>industry?.trim().toLocaleLowerCase('en-US')||'';
const valid=(entry:MaturityAssessment)=>entry.record.stage==='submitted'&&entry.record.reviewStatus==='ready'&&!entry.record.isDemo;
const matchingQuestions=(entry:MaturityAssessment,filters:IndustryBenchmarkFilters)=>getQuestions(entry.record).filter(q=>
  (!filters.domain||q.domain===filters.domain)&&
  (!filters.domainElement||dimensionValue(q,'domainElement')===filters.domainElement)&&
  (!filters.processCategory||dimensionValue(q,'processCategory')===filters.processCategory)
);
const narrow=(entry:MaturityAssessment,questions:ReturnType<typeof getQuestions>):MaturityAssessment=>({...entry,record:{...entry.record,questionSnapshot:questions}});
const relevant=(entries:MaturityAssessment[],filters:IndustryBenchmarkFilters)=>entries.map(entry=>narrow(entry,matchingQuestions(entry,filters))).filter(entry=>entry.record.questionSnapshot.length>0);
const scoredOwnerCount=(entries:MaturityAssessment[])=>new Set(entries.filter(entry=>analyzeAssessment(entry.record).overall!==null).map(entry=>entry.ownerId)).size;
const measure=(entries:MaturityAssessment[]):BenchmarkMetric=>({
  ...maturityMetric(entries),scoredOrganizations:scoredOwnerCount(entries),
  questionnaires:new Set(entries.map(entry=>questionnaireSignature(entry.record))).size
});
/** Peer computations deliberately never contain the selected organization's observations. */
function row(id:string,label:string,peers:MaturityAssessment[],organization:MaturityAssessment[]):BenchmarkRow{
  const p=measure(peers),o=measure(organization);
  const reportable=p.scoredOrganizations>=MIN_INDUSTRY_PEERS;
  const peerScore=reportable?p.score:null,organizationScore=o.score;
  return {id,label,peerScore,organizationScore,
    peerCount:reportable?p.scoredOrganizations:null,peerCoverage:reportable?p.coverage:null,
    organizationCoverage:o.assessments?o.coverage:null,
    gap:peerScore!==null&&organizationScore!==null?roundScore(organizationScore-peerScore):null};
}
const grouped=(peers:MaturityAssessment[],organization:MaturityAssessment[],dimension:QuestionDimension):BenchmarkRow[]=>{
  const peerGroups=groupMaturity(peers,dimension),orgGroups=groupMaturity(organization,dimension);
  const ids=new Map<string,string>();for(const item of [...peerGroups,...orgGroups])ids.set(item.id,item.label);
  const subset=(entries:MaturityAssessment[],id:string)=>entries.map(entry=>narrow(entry,getQuestions(entry.record).filter(q=>dimensionValue(q,dimension)===id))).filter(entry=>entry.record.questionSnapshot.length>0);
  return [...ids].map(([id,label])=>row(id,label,subset(peers,id),subset(organization,id))).sort((a,b)=>a.label.localeCompare(b.label));
};
function periodKey(date:string,period:BenchmarkPeriod){
  if(!/^\d{4}-\d{2}/.test(date))return '';
  if(period==='month')return date.slice(0,7);
  return `${date.slice(0,4)} Q${Math.ceil(Number(date.slice(5,7))/3)}`;
}
/** Existing snapshot scorer + one latest relevant released questionnaire per account.
 * Industry values are frozen at submission; changing a profile later does not rewrite historical cohorts.
 * Dates filter submission dates. A period can have a different set of organizations from the next.
 */
export function buildIndustryBenchmark(source:MaturityAssessment[],filters:IndustryBenchmarkFilters){
  const industry=industryKey(filters.industry);
  const matching=source.filter(entry=>valid(entry)&&industry&&industryKey(entry.record.company?.industry)===industry&&
    (!filters.from||dateFor(entry).slice(0,10)>=filters.from)&&(!filters.to||dateFor(entry).slice(0,10)<=filters.to));
  const filtered=relevant(matching,filters);
  const peers=filtered.filter(entry=>entry.ownerId!==filters.organization);
  const own=filters.organization?filtered.filter(entry=>entry.ownerId===filters.organization):[];
  const latestPeers=latestByOrganization(peers),latestOrganization=latestByOrganization(own);
  const peer=measure(latestPeers),organization=measure(latestOrganization);
  const reportable=peer.scoredOrganizations>=MIN_INDUSTRY_PEERS;
  const periods=new Map<string,{peer:MaturityAssessment[];organization:MaturityAssessment[]}>();
  for(const entry of filtered){
    const key=periodKey(dateFor(entry),filters.period);if(!key)continue;
    const value=periods.get(key)||{peer:[],organization:[]};
    (entry.ownerId===filters.organization?value.organization:value.peer).push(entry);
    periods.set(key,value);
  }
  const trend:BenchmarkTrend[]=[...periods].sort(([a],[b])=>a.localeCompare(b)).map(([period,entries])=>{
    const p=measure(latestByOrganization(entries.peer)),o=measure(latestByOrganization(entries.organization));
    const visible=p.scoredOrganizations>=MIN_INDUSTRY_PEERS;
    return {period,peerScore:visible?p.score:null,organizationScore:o.score,peerCount:visible?p.scoredOrganizations:null};
  });
  return {
    industryScore:reportable?peer.score:null,industryCoverage:reportable?peer.coverage:null,
    peerCount:reportable?peer.scoredOrganizations:null,hasEnoughPeers:reportable,
    organizationScore:organization.score,organizationCoverage:organization.assessments?organization.coverage:null,
    gap:reportable&&peer.score!==null&&organization.score!==null?roundScore(organization.score-peer.score):null,
    questionnaires:reportable?peer.questionnaires:null,
    domains:grouped(latestPeers,latestOrganization,'domain'),
    elements:grouped(latestPeers,latestOrganization,'domainElement'),
    processes:grouped(latestPeers,latestOrganization,'processCategory'),
    trend
  };
}
/** Only return public classification labels, never any other customer's name. */
export function industryBenchmarkOptions(source:MaturityAssessment[],industry:string,domain:string,domainElement:string){
  const relevantEntries=source.filter(entry=>valid(entry)&&(!industry||industryKey(entry.record.company?.industry)===industryKey(industry)));
  const option=(dimension:QuestionDimension,predicate:(q:ReturnType<typeof getQuestions>[number])=>boolean)=>{
    const values=new Map<string,string>();
    for(const entry of relevantEntries)for(const q of getQuestions(entry.record).filter(predicate))values.set(dimensionValue(q,dimension),dimensionLabel(q,dimension,entry.record));
    return [...values].map(([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label));
  };
  return {
    domain:option('domain',()=>true),
    domainElement:option('domainElement',q=>!domain||q.domain===domain),
    processCategory:option('processCategory',q=>(!domain||q.domain===domain)&&(!domainElement||dimensionValue(q,'domainElement')===domainElement))
  };
}
export function availableIndustries(source:MaturityAssessment[]):string[]{
  const labels=new Map<string,string>();
  for(const entry of source)if(valid(entry)){
    const label=entry.record.company.industry?.trim();if(label)labels.set(industryKey(label),label);
  }
  return [...labels.values()].sort((a,b)=>a.localeCompare(b));
}
