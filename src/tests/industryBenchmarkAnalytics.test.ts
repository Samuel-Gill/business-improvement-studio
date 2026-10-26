import {describe,expect,it} from 'vitest';
import {createAssessment} from '../services/assessmentService';
import {buildIndustryBenchmark,availableIndustries,DEFAULT_INDUSTRY_FILTERS,industryBenchmarkOptions} from '../services/industryBenchmarkAnalytics';
import type {MaturityAssessment} from '../types/maturity';
import type {AssessmentQuestion} from '../types/assessment';
const base:AssessmentQuestion={id:'Q1',domain:'hr',subcategory:'Workforce Planning',question:'How mature is planning?',responseType:'maturity',weight:1,quickAssessment:true,detailedAssessment:true,required:true,allowComments:true,processCategoryId:'planning',processCategoryName:'Workforce Planning',domainElementId:'business-process',domainElementName:'Business Process'};
function assessment(owner:string,score:string,options:{id?:string;industry?:string;date?:string;domain?:string;process?:string;status?:'pending'|'ready';additional?:AssessmentQuestion[]}={}):MaturityAssessment{
  const question={...base,id:`${options.domain||'hr'}-Q1`,domain:options.domain||'hr',processCategoryId:options.process||'planning',processCategoryName:options.process||'Workforce Planning'};
  const questions=[question,...(options.additional||[])];
  const record=createAssessment({organizationName:`Company ${owner}`,industry:options.industry??'Manufacturing',contactPerson:'Jane Smith',contactEmail:'jane@example.com',assessmentType:'detailed',consent:true},'detailed',{},questions);
  record.id=options.id||`${owner}-1`;record.submittedAt=`${options.date||'2026-08-15'}T12:00:00Z`;record.stage='submitted';record.reviewStatus=options.status||'ready';
  record.answers=Object.fromEntries(questions.map(q=>[q.id,{value:score,updatedAt:record.submittedAt!}]));
  return {id:record.id,ownerId:owner,accountActive:true,record};
}
const five=Array.from({length:5},(_,i)=>assessment(`peer${i+1}`,'Established'));
const filters={...DEFAULT_INDUSTRY_FILTERS,industry:'Manufacturing',organization:'target'};
describe('private industry benchmarking',()=>{
  it('excludes the selected organization from the peer average and weights each independent organization equally',()=>{
    const selected=assessment('target','Not Established');
    const repeated=assessment('peer1','Not Established',{id:'peer1-old',date:'2026-07-01'});
    const result=buildIndustryBenchmark([...five,repeated,selected],filters);
    expect(result.industryScore).toBe(4);
    expect(result.organizationScore).toBe(1);
    expect(result.gap).toBe(-3);
    expect(result.peerCount).toBe(5);
    expect(result.domains.find(row=>row.id==='hr')).toMatchObject({peerScore:4,organizationScore:1,peerCount:5});
  });
  it('suppresses averages, domain scores, process scores and trend periods with fewer than five scored peers',()=>{
    const selected=assessment('target','Optimized');
    const result=buildIndustryBenchmark([...five.slice(0,4),selected],filters);
    expect(result.industryScore).toBeNull();expect(result.peerCount).toBeNull();expect(result.organizationScore).toBe(5);
    expect(result.domains[0].peerScore).toBeNull();expect(result.processes[0].peerScore).toBeNull();
    expect(result.trend[0].peerScore).toBeNull();
  });
  it('does not count unknown, N/A, or unanswered responses as scored peer organizations',()=>{
    const result=buildIndustryBenchmark([...five.slice(0,4),assessment('peer5','unknown'),assessment('target','Established')],filters);
    expect(result.peerCount).toBeNull();expect(result.industryScore).toBeNull();
  });
  it('suppresses subgroups independently even if the overall industry has enough peers',()=>{
    const partial=five.map((entry,i)=>i===0?assessment('peer1','Established',{additional:[{...base,id:'FIN',domain:'finance',processCategoryId:'close',processCategoryName:'Financial close'}]}):entry);
    const result=buildIndustryBenchmark([...partial,assessment('target','Optimized')],filters);
    expect(result.peerCount).toBe(5);
    expect(result.domains.find(row=>row.id==='finance')?.peerScore).toBeNull();
    expect(result.processes.find(row=>row.id==='close')?.peerCount).toBeNull();
  });
  it('counts only released snapshots for the frozen industry, ignores other industries, and honors submission dates',()=>{
    const result=buildIndustryBenchmark([...five,assessment('sixth','Optimized',{status:'pending'}),assessment('seventh','Optimized',{industry:'Retail'})],filters);
    expect(result.industryScore).toBe(4);
    expect(availableIndustries([...five,assessment('x','Established',{industry:'RETAIL',status:'pending'})])).toEqual(['Manufacturing']);
    expect(buildIndustryBenchmark(five,{...filters,from:'2027-01-01'}).industryScore).toBeNull();
  });
  it('filters by domain and process and uses the latest relevant questionnaire, not the latest unrelated questionnaire',()=>{
    const entries=[...five,assessment('peer1','Not Established',{id:'peer1-finance',date:'2026-10-01',domain:'finance'}),assessment('target','Optimized')];
    const result=buildIndustryBenchmark(entries,{...filters,domain:'hr',processCategory:'planning'});
    expect(result.industryScore).toBe(4);expect(result.domains.map(group=>group.id)).toEqual(['hr']);
    const options=industryBenchmarkOptions(entries,'Manufacturing','hr','business-process');
    expect(options.domain.map(item=>item.id)).toEqual(['finance','hr']);
    expect(options.processCategory.map(item=>item.id)).toEqual(['planning']);
  });
  it('suppresses sparse quarters even when the overall selected interval has enough scored peers',()=>{
    const entries=[...five.slice(0,3).map(entry=>assessment(entry.ownerId,'Established',{date:'2026-08-01'})),
      ...five.slice(3).map((entry,i)=>assessment(entry.ownerId,'Established',{date:i===0?'2026-10-01':'2026-11-01'}))];
    const result=buildIndustryBenchmark(entries,{...filters,organization:'',period:'quarter'});
    expect(result.industryScore).toBe(4);
    expect(result.trend.every(point=>point.peerScore===null)).toBe(true);
  });
  it('does not mutate assessment snapshots or reveal competitors as output fields',()=>{
    const entries=[...five,assessment('target','Informal')],before=JSON.stringify(entries);
    const output=buildIndustryBenchmark(entries,filters);
    expect(JSON.stringify(entries)).toBe(before);
    expect(JSON.stringify(output)).not.toContain('Company peer1');
    expect(output.organizationScore).toBe(2);
  });
});
