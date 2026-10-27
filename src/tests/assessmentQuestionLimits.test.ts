import {describe,it,expect} from 'vitest';
import {selectScopedQuestions,configuredQuestionCount} from '../services/assessmentQuestionLimits';
import {createBusinessAssessment} from '../services/assessmentService';
import {getAssessmentAreaDefinition} from '../data/assessmentAreaDefinitions';
import type {AssessmentQuestion,CompanyInfo} from '../types/assessment';

const company:CompanyInfo={organizationName:'Test Organization',industry:'Manufacturing',contactPerson:'Example',contactEmail:'example@example.org',assessmentType:'detailed',consent:true};
const make=(domain:string,index:number):AssessmentQuestion=>({
  id:`${domain}-${index}`,domain,subcategory:`Process ${index%4}`,question:`Question ${index}`,
  responseType:'maturity',weight:1,quickAssessment:false,detailedAssessment:true,
  required:true,allowComments:true
});
const bank:AssessmentQuestion[]=[
  ...Array.from({length:13},(_,index)=>make('hr',index)),
  ...Array.from({length:7},(_,index)=>make('integration',index))
];

describe('consultant-configured per-domain question counts',()=>{
  it('defaults to all questions when no counts are configured',()=>{
    expect(selectScopedQuestions(bank,['hr','integration'],{}).map(q=>q.id)).toEqual(bank.map(q=>q.id));
    expect(configuredQuestionCount(13,undefined)).toBe(13);
  });
  it('selects exact per-domain counts spread across the entire source inventory',()=>{
    const selected=selectScopedQuestions(bank,['hr','integration'],{hr:4,integration:3});
    expect(selected.filter(q=>q.domain==='hr').map(q=>q.id)).toEqual(['hr-1','hr-4','hr-8','hr-11']);
    expect(selected.filter(q=>q.domain==='integration').map(q=>q.id)).toEqual(['integration-1','integration-3','integration-5']);
    expect(bank).toHaveLength(20);
  });
  it('limits only newly created snapshots and keeps historical ones frozen',()=>{
    const previous=createBusinessAssessment(company,{},bank,['hr','integration']);
    const next=createBusinessAssessment(company,{},bank,['hr','integration'],undefined,{hr:4,integration:3});
    expect(previous.questionSnapshot).toHaveLength(20);
    expect(next.questionSnapshot).toHaveLength(7);
    expect(previous.questionSnapshot).toHaveLength(20);
    expect(next.selectedDomains).toEqual(['hr','integration']);
  });
  it('does not include unassigned domains and caps a stale count if the question bank shrinks',()=>{
    const actual=selectScopedQuestions(bank,['integration'],{hr:12,integration:20});
    expect(actual).toHaveLength(7);
    expect(actual.every(q=>q.domain==='integration')).toBe(true);
  });
  it('rejects zero, fractional and nonnumeric configured amounts rather than creating empty assessments',()=>{
    for(const amount of [0,-1,1.5,Number.NaN]){
      expect(()=>selectScopedQuestions(bank,['hr'],{hr:amount})).toThrow('Invalid number');
    }
  });
  it('provides an independent Integration explanation for About panels',()=>{
    const copy=getAssessmentAreaDefinition('integration');
    expect(copy?.summary).toMatch(/business|system|integration|process/i);
    expect(copy?.overview).toContain('Integration assessment');
    expect(copy?.focus).toContain('monitoring');
  });
});
