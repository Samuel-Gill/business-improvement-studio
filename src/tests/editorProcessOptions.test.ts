import {describe,expect,it} from 'vitest';
import {defaultProcessType,getEditorProcessOptions} from '../services/editorProcessOptions';
import type {AssessmentQuestion,ProcessOption} from '../types/assessment';
const question=(id:string,domain:string,element:string,category:string):AssessmentQuestion=>({
  id,domain,domainElementId:element,subcategory:'Process',question:'Example process question?',
  responseType:'maturity',weight:1,quickAssessment:false,detailedAssessment:true,
  required:true,allowComments:true,processCategoryId:category
});
const entry=(id:string,name:string,type_id='support',parent_id:string|null=null):ProcessOption=>({
  id,name,type_id,parent_id,description:'',example:''
});
const processes=[
  entry('tech-architecture','Technical Architecture'),entry('tech-security','Security Infrastructure'),
  entry('hr-workforce','Workforce Planning'),entry('hr-payroll','Payroll'),
  entry('legal-privacy','Data Privacy Compliance','management'),
  entry('ocm-change','Change Impact Analysis','management'),
  entry('tech-md','Technical Object Catalogue'),
  entry('tech-control','Backup and Restore Control','support','tech-architecture'),
  entry('unused','Unused global catalog')
];
const rows=[
  {active:true,content:question('T1','technology','business-process','tech-architecture')},
  {active:true,content:question('T2','technology','business-process','tech-security')},
  {active:true,content:question('T3','technology','master-data','tech-md')},
  {active:true,content:question('H1','hr','business-process','hr-workforce')},
  {active:true,content:question('H2','hr','business-process','hr-payroll')},
  {active:true,content:question('L1','legal','business-process','legal-privacy')},
  {active:true,content:question('O1','ocm','business-process','ocm-change')},
  {active:false,content:question('T-OLD','technology','business-process','unused')}
];
const ids=(domain:string,element:string,current?:string,all=false)=>
  getEditorProcessOptions(rows,processes,domain,element,current,all).map(p=>p.id);
describe('Question editor domain-aware Business Process catalog',()=>{
  it('shows only active Technical Business Process groups, without HR, Legal or OCM',()=>{
    expect(ids('technology','business-process')).toEqual(['tech-security','tech-architecture']);
  });
  it('does not mix Master Data or inactive/retired mappings with Business Processes',()=>{
    expect(ids('technology','master-data')).toEqual(['tech-md']);
    expect(ids('hr','business-process')).toEqual(['hr-payroll','hr-workforce']);
    expect(ids('legal','business-process')).toEqual(['legal-privacy']);
  });
  it('retains an existing selection during editing, including retired questions',()=>{
    expect(ids('technology','business-process','unused')).toContain('unused');
    expect(ids('technology','business-process','hr-payroll')).toContain('hr-payroll');
    expect(ids('technology','business-process')).not.toContain('unused');
  });
  it('shared catalog opt-in makes unrelated processes available intentionally',()=>{
    expect(ids('technology','business-process',undefined,true)).toContain('ocm-change');
    expect(ids('technology','business-process',undefined,true)).not.toContain('tech-control');
  });
  it('supplies compatible legacy types for new process creation',()=>{
    expect(defaultProcessType('technology','business-process')).toBe('support');
    expect(defaultProcessType('legal','business-process')).toBe('management');
    expect(defaultProcessType('sales-distribution','business-process')).toBe('operational');
    expect(defaultProcessType('sales-distribution','master-data')).toBe('support');
  });
});
