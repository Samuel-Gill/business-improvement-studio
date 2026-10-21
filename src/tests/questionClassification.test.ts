import {describe,expect,it} from 'vitest';
import {assessmentQuestions} from '../data/assessmentQuestions';
import {createAssessment} from '../services/assessmentService';
import {applyQuestionClassification,optionsForKind} from '../services/questionClassification';
import type {QuestionClassificationOption, CompanyInfo} from '../types/assessment';

const options:QuestionClassificationOption[]=[
  {kind:'domain_element',id:'master-data',label:'Master Data',description:'',position:0},
  {kind:'domain_element',id:'reporting',label:'Reporting',description:'',position:1},
  {kind:'change_element',id:'people',label:'People',description:'',position:0},
  {kind:'change_element',id:'technology',label:'Technology',description:'',position:1},
];
const example={...assessmentQuestions[0],domainElementId:'master-data',transformationElementId:'technology'};
const company:CompanyInfo={organizationName:'Example Co',industry:'Services',contactPerson:'Example Person',contactEmail:'test@example.com',assessmentType:'quick',consent:true};

describe('Domain / Transformation classification',()=>{
  it('reuses each selection list across all domains',()=>{
    expect(optionsForKind(options,'domain_element').map(o=>o.label)).toEqual(['Master Data','Reporting']);
    expect(optionsForKind(options,'change_element').map(o=>o.label)).toEqual(['People','Technology']);
  });
  it('saves stable labels with a new question',()=>{
    const classified=applyQuestionClassification(example,options,true);
    expect(classified.domainElementName).toBe('Master Data');
    expect(classified.transformationElementName).toBe('Technology');
  });
  it('requires Domain Element but allows POPIT to remain genuinely blank',()=>{
    expect(()=>applyQuestionClassification({...example,domainElementId:'unknown'},options,true)).toThrow('Domain Element');
    expect(()=>applyQuestionClassification({...example,domainElementId:undefined},options,true)).toThrow('Domain Element');
    const blank=applyQuestionClassification({...example,transformationElementId:undefined,transformationElementName:undefined},options,true);
    expect(blank.transformationElementId).toBeUndefined();
    expect(blank.transformationElementName).toBeUndefined();
    expect(()=>applyQuestionClassification({...example,transformationElementId:'invalid'},options,true)).toThrow('Transformation');
  });
  it('keeps old questions unclassified until an administrator chooses values',()=>{
    const legacy=assessmentQuestions[0];
    expect(applyQuestionClassification(legacy,options,false)).toEqual(legacy);
  });
  it('freezes the classifications in assessment snapshots without editing existing questions',()=>{
    const updated=applyQuestionClassification(example,options,true);
    const record=createAssessment(company,'quick',{},[updated], [updated.domain]);
    expect(record.questionSnapshot[0].domainElementName).toBe('Master Data');
    expect(record.questionSnapshot[0].transformationElementName).toBe('Technology');
    expect(assessmentQuestions[0].domainElementId).toBeUndefined();
  });
});
