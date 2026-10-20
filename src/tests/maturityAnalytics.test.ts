import {describe,expect,it} from 'vitest';
import {createAssessment} from '../services/assessmentService';
import {analyzeAssessment} from '../services/scoringService';
import {buildMaturityInsights,maturityFilterOptions,questionnaireSignature,UNCLASSIFIED} from '../services/maturityAnalytics';
import {collectMaturityPages} from '../services/maturityService';
import {DEFAULT_MATURITY_FILTERS,type MaturityAssessment} from '../types/maturity';
import type {AssessmentQuestion} from '../types/assessment';
const base:AssessmentQuestion={id:'A',domain:'hr',subcategory:'Workforce Planning',question:'A question',responseType:'maturity',weight:1,quickAssessment:true,detailedAssessment:true,required:true,allowComments:true,processCategoryId:'hr-planning',processCategoryName:'Workforce Planning',domainElementId:'business-process',domainElementName:'Business Process',transformationElementId:'people',transformationElementName:'People'};
function assessment(ownerId:string,id:string,answers:Record<string,string>,questions=[base],date='2026-10-01'):MaturityAssessment{
  const record=createAssessment({organizationName:ownerId,industry:'Services',contactPerson:'',contactEmail:'',assessmentType:'detailed',consent:true},'detailed',{},questions);
  record.id=id;record.stage='submitted';record.submittedAt=`${date}T12:00:00Z`;record.reviewStatus='pending';record.questionBankVersion='original';
  record.answers=Object.fromEntries(Object.entries(answers).map(([key,value])=>[key,{value,updatedAt:record.submittedAt!}]));
  return {id,ownerId,accountActive:true,record};
}
const filters={...DEFAULT_MATURITY_FILTERS};
describe('snapshot-based organization maturity insights',()=>{
  it('reuses the existing scorer, including question and domain weights and reverse scores',()=>{
    const questions=[{...base,weight:3},{...base,id:'B',domain:'finance',weight:2,reverseScored:true},{...base,id:'C',weight:1}];
    const entry=assessment('Org A','1',{A:'Optimized',B:'Not Established',C:'Informal'},questions);
    expect(buildMaturityInsights([entry],filters).metric.score).toBe(analyzeAssessment(entry.record).overall);
  });
  it('uses stored snapshots without changing original scores or guessing current classifications',()=>{
    const entry=assessment('Org A','1',{A:'Established'},[{...base,domainElementId:undefined,domainElementName:undefined,transformationElementId:undefined,transformationElementName:undefined}]);
    const before=JSON.stringify(entry);
    const result=buildMaturityInsights([entry],filters);
    expect(result.changes[0].label).toBe('Unclassified');expect(result.domainElements[0].id).toBe(UNCLASSIFIED);
    expect(JSON.stringify(entry)).toBe(before);
  });
  it('excludes N/A, unknown, informational and unanswered values from scores and preserves coverage',()=>{
    const entry=assessment('Org A','1',{A:'unknown',B:'not_applicable',C:'Optimized'},[base,{...base,id:'B'},{...base,id:'C',scoringRule:'informational'}]);
    const result=buildMaturityInsights([entry],filters);
    expect(result.metric).toMatchObject({score:null,coverage:0,scored:0,available:3});expect(result.domains[0].score).toBeNull();
  });
  it('never treats a missing domain as zero or substitutes an older scope for the latest survey',()=>{
    const hr=assessment('Org A','1',{A:'Optimized'});
    const finance=assessment('Org A','2',{B:'Informal'},[{...base,id:'B',domain:'finance'}],'2026-10-02');
    expect(buildMaturityInsights([hr,finance],{...filters,domain:'hr'}).metric.score).toBeNull();
    expect(buildMaturityInsights([hr,finance],{...filters,domain:'hr',mode:'all'}).metric.score).toBe(5);
    expect(buildMaturityInsights([finance],filters).domains.map(domain=>domain.id)).toEqual(['finance']);
  });
  it('balances organizations rather than allowing repeated submissions or question counts to dominate',()=>{
    const a=assessment('Org A','1',{A:'Optimized'}),a2=assessment('Org A','2',{A:'Optimized'},[base],'2026-10-02'),b=assessment('Org B','3',{A:'Not Established'});
    expect(buildMaturityInsights([a,a2,b],filters).metric.score).toBe(3);
    expect(buildMaturityInsights([a,a2,b],{...filters,mode:'all'}).metric.score).toBe(3);
  });
  it.each(['domain','domainElement','processCategory','changeElement','subprocess'] as const)('recomputes maturity for the %s question filter',dimension=>{
    const questions=[{...base,subprocessId:'plan',subprocessName:'Plan'},{...base,id:'B',domain:'finance',domainElementId:'reporting',transformationElementId:'technology',processCategoryId:'accounting',subprocessId:'close'}];
    const entry=assessment('Org A','1',{A:'Optimized',B:'Not Established'},questions);
    const value=({domain:'hr',domainElement:'business-process',processCategory:'hr-planning',changeElement:'people',subprocess:'plan'})[dimension];
    expect(buildMaturityInsights([entry],{...filters,[dimension]:value}).metric).toMatchObject({score:5,scored:1,available:1});
  });
  it('builds historical/custom/HR filter options from snapshots and scopes process categories by domain',()=>{
    const hr=assessment('Org A','1',{A:'Established'},[{...base,processCategoryName:undefined,importBatch:'tsg-hr-business-process-20261020'}]);
    hr.record.domainNames={hr:'Historical People Domain'};
    const custom=assessment('Org B','2',{A:'Established'},[{...base,domain:'custom-domain',processCategoryId:'custom-process',processCategoryName:'Custom Process'}]);
    const options=maturityFilterOptions([hr,custom],'hr');
    expect(options.domain.find(option=>option.id==='hr')?.label).toBe('Historical People Domain');
    expect(options.processCategory).toEqual([{id:'hr-planning',label:'Workforce Planning'}]);
    expect(options.domain.some(option=>option.id==='custom-domain')).toBe(true);
  });
  it('keeps original assessment IDs for drilldown and separates cohort time series from repeated organization submissions',()=>{
    const a=assessment('Org A','1',{A:'Informal'},[base],'2026-09-01'),b=assessment('Org A','2',{A:'Established'},[base],'2026-10-01');
    const result=buildMaturityInsights([a,b],{...filters,organization:'Org A'});
    expect(result.organizations[0].assessmentIds).toEqual(['2']);expect(result.individualTrend.map(point=>point.id)).toEqual(['1','2']);
    expect(result.trend.map(point=>point.score)).toEqual([2,4]);
    expect(buildMaturityInsights([a],filters).trend).toHaveLength(1);
  });
  it('filters organization, industry, account status, dates and release status',()=>{
    const a=assessment('Org A','1',{A:'Established'});const b=assessment('Org B','2',{A:'Informal'});b.accountActive=false;b.record.company.industry='Retail';b.record.reviewStatus='ready';
    expect(buildMaturityInsights([a,b],{...filters,industry:'Retail',accountStatus:'inactive',releaseStatus:'ready',from:'2026-10-01',to:'2026-10-01'}).organizations.map(org=>org.id)).toEqual(['Org B']);
    expect(buildMaturityInsights([a,b],{...filters,from:'2027-01-01'}).metric.score).toBeNull();
  });
  it('detects questionnaire scope differences independently of timestamp-style bank version identifiers',()=>{
    const a=assessment('Org A','1',{A:'Established'}),b=assessment('Org B','2',{A:'Established'});b.record.questionBankVersion='new timestamp';
    expect(questionnaireSignature(a.record)).toBe(questionnaireSignature(b.record));
    b.record.questionSnapshot[0]={...b.record.questionSnapshot[0],weight:2};
    expect(questionnaireSignature(a.record)).not.toBe(questionnaireSignature(b.record));
    expect(buildMaturityInsights([a,b],filters).questionnaireCount).toBe(2);
  });
  it('handles zero, one and many organizations without manufacturing scores',()=>{
    expect(buildMaturityInsights([],filters).metric.score).toBeNull();
    const entries=Array.from({length:30},(_,index)=>assessment(`Org ${index}`,String(index),{A:'Established'}));
    expect(buildMaturityInsights(entries,filters).organizations).toHaveLength(30);
  });
  it('pages through more than 1,000 records and refuses a stalled cursor',async()=>{
    const rows=Array.from({length:1253},(_,index)=>{const entry=assessment('Org',String(index).padStart(6,'0'),{A:'Established'});return {id:entry.id,owner_id:entry.ownerId,account_active:true,review_status:'pending' as const,data:entry.record};});
    let calls=0;
    const actual=await collectMaturityPages(async after=>{calls++;return rows.filter(row=>after===null||row.id>after).slice(0,250);});
    expect(actual).toHaveLength(1253);expect(calls).toBe(7);
    let count=0;await expect(collectMaturityPages(async()=>count++<2?[rows[0]]:[])).rejects.toThrow(/advance/);
  });
});
