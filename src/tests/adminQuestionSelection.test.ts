import {describe,expect,it} from 'vitest';
import {selectScopedQuestions} from '../services/assessmentQuestionLimits';
import type {AssessmentQuestion} from '../types/assessment';

const q=(domain:string,id:string,conditional?:string):AssessmentQuestion=>({
  id,domain,subcategory:'Planning',question:`Question ${id}`,responseType:'maturity',weight:1,
  quickAssessment:false,detailedAssessment:true,allowComments:true,required:true,
  ...(conditional?{conditionalRules:[{questionId:conditional,operator:'equals' as const,value:'Established'}]}:{})
});
const bank=[q('hr','A'),q('hr','B'),q('hr','C','B'),q('hr','D'),q('legal','L')];

describe('administrator-selected assessment questions',()=>{
  it('preserves automatic selection as the default',()=>{
    expect(selectScopedQuestions(bank,['hr'],{hr:2}).map(v=>v.id)).toEqual(['B','D']);
  });
  it('uses the exact admin-selected IDs in published order, not the order the checkboxes were clicked',()=>{
    expect(selectScopedQuestions(bank,['hr'],{hr:2},{hr:['D','A']}).map(v=>v.id)).toEqual(['A','D']);
  });
  it('supports explicit choices for one domain and automatic choices for another',()=>{
    expect(selectScopedQuestions(bank,['hr','legal'],{hr:2},{hr:['A','D']}).map(v=>v.id)).toEqual(['A','D','L']);
  });
  it('refuses mismatched counts, duplicate IDs and unknown or out-of-domain IDs',()=>{
    for(const ids of [['A'],['A','A'],['A','L'],['A','UNKNOWN'],[]]){
      expect(()=>selectScopedQuestions(bank,['hr'],{hr:2},{hr:ids})).toThrow('Invalid explicit question selection');
    }
  });
  it('protects conditional questions by requiring the source question',()=>{
    expect(()=>selectScopedQuestions(bank,['hr'],{hr:2},{hr:['C','D']})).toThrow('conditional prerequisite');
    expect(selectScopedQuestions(bank,['hr'],{hr:2},{hr:['B','C']}).map(v=>v.id)).toEqual(['B','C']);
  });
  it('does not add questions from unassigned domains',()=>{
    expect(selectScopedQuestions(bank,['legal'],{}, {hr:['A','D']}).map(v=>v.id)).toEqual(['L']);
  });
});
