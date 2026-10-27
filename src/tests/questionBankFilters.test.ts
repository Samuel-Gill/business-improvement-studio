import {describe,expect,it} from 'vitest';
import {filterQuestionBank,getQuestionBankFilterOptions,UNCLASSIFIED_FILTER} from '../services/questionBankFilters';
import type {QuestionBankFilterState,QuestionBankRow} from '../services/questionBankFilters';
import type {AssessmentDomainOption,AssessmentQuestion,MasterDataObjectOption,ProcessOption,QuestionClassificationOption} from '../types/assessment';

const base:AssessmentQuestion={
  id:'BP-01',domain:'finance',subcategory:'Cash management',question:'How are incoming payments reconciled?',
  responseType:'maturity',weight:1,quickAssessment:false,detailedAssessment:true,
  required:true,allowComments:true,processTypeId:'management',processCategoryId:'cash',
  domainElementId:'business-process',domainElementName:'Business Process',
  transformationElementId:'unclassified',transformationElementName:'Unclassified'
};
const rows:QuestionBankRow[]=[
  {id:'BP-01',active:true,position:0,content:base},
  {id:'MD-01',active:true,position:1,content:{...base,id:'MD-01',question:'Who validates supplier bank details?',
    subcategory:'Business Partner – Supplier',processCategoryId:'supplier',processCategoryName:'Business Partner – Supplier',
    domainElementId:'master-data',domainElementName:'Master Data',dataObjectId:'bank-details',dataObjectName:'Supplier bank details',
    transformationElementId:'information',transformationElementName:'Information'}},
  {id:'MD-02',active:true,position:2,content:{...base,id:'MD-02',question:'How is the chart of accounts controlled?',
    subcategory:'General Ledger',processCategoryId:'ledger',processCategoryName:'General Ledger',
    domainElementId:'master-data',domainElementName:'Master Data',dataObjectId:'chart',dataObjectName:'Chart of accounts',
    transformationElementId:'information',transformationElementName:'Information'}},
  {id:'LEGACY',active:false,position:3,content:{...base,id:'LEGACY',question:'Historic Finance assessment',
    processCategoryId:undefined,domainElementId:undefined,domainElementName:undefined,
    transformationElementId:undefined,transformationElementName:undefined,subcategory:'Historic Finance'}},
  {id:'HR-01',active:true,position:4,content:{...base,id:'HR-01',domain:'hr',subcategory:'Recruiting',
    processCategoryId:'recruit',question:'Are candidates interviewed?',transformationElementId:'people',transformationElementName:'People'}}
];
const domains:AssessmentDomainOption[]=[
  {id:'finance',label:'Finance & Accounting',description:'',active:true,position:0},
  {id:'hr',label:'People & Organization',description:'',active:true,position:1}
];
const processes:ProcessOption[]=[
  {id:'cash',name:'Cash management',type_id:'management',parent_id:null,description:'',example:''},
  {id:'supplier',name:'Business Partner – Supplier',type_id:'support',parent_id:null,description:'',example:''},
  {id:'ledger',name:'General Ledger',type_id:'support',parent_id:null,description:'',example:''},
  {id:'recruit',name:'Recruiting',type_id:'support',parent_id:null,description:'',example:''}
];
const classifications:QuestionClassificationOption[]=[
  {kind:'domain_element',id:'business-process',label:'Business Process',position:0,description:''},
  {kind:'domain_element',id:'master-data',label:'Master Data',position:1,description:''},
  {kind:'domain_element',id:'reporting',label:'Reporting',position:2,description:''},
  {kind:'change_element',id:'people',label:'People',position:0,description:''},
  {kind:'change_element',id:'information',label:'Information',position:1,description:''},
  {kind:'change_element',id:'unclassified',label:'Unclassified',position:2,description:''}
];
const objects:MasterDataObjectOption[]=[
  {id:'bank-details',domain_id:'finance',category_id:'supplier',name:'Supplier bank details',description:''},
  {id:'chart',domain_id:'finance',category_id:'ledger',name:'Chart of accounts',description:''}
];
const initial:QuestionBankFilterState={search:'',domain:'',domainElement:'',category:'',dataObject:'',popit:'',status:'all'};
const filtered=(changes:Partial<QuestionBankFilterState>)=>filterQuestionBank(rows,{...initial,...changes},domains,processes).map(row=>row.id);

describe('Question Bank search and cascading classification filters',()=>{
  it('uses Domain Element instead of legacy Management process type',()=>{
    expect(filtered({domain:'finance',domainElement:'business-process'})).toEqual(['BP-01']);
    expect(filtered({domain:'finance',domainElement:'master-data'})).toEqual(['MD-01','MD-02']);
  });
  it('restricts business process / area options by domain and domain element',()=>{
    const choices=getQuestionBankFilterOptions(rows,{domain:'finance',domainElement:'master-data',category:''},classifications,processes,objects);
    expect(choices.categories.map(choice=>choice.label)).toEqual(['Business Partner – Supplier','General Ledger']);
    expect(choices.categories.some(choice=>choice.label==='Recruiting')).toBe(false);
    expect(choices.domainElements.map(choice=>choice.label)).toContain('Reporting');
  });
  it('narrows Data Objects to the selected Master Data Area',()=>{
    const choices=getQuestionBankFilterOptions(rows,{domain:'finance',domainElement:'master-data',category:'supplier'},classifications,processes,objects);
    expect(choices.dataObjects).toEqual([{value:'bank-details',label:'Supplier bank details'}]);
    expect(filtered({domain:'finance',domainElement:'master-data',category:'supplier',dataObject:'bank-details'})).toEqual(['MD-01']);
  });
  it('filters POPIT independently of Domain Element and legacy Process Type',()=>{
    expect(filtered({domain:'finance',popit:'information'})).toEqual(['MD-01','MD-02']);
    expect(filtered({domain:'finance',popit:'unclassified',domainElement:'business-process'})).toEqual(['BP-01']);
  });
  it('preserves status filters and supports historically unclassified retired questions',()=>{
    expect(filtered({domain:'finance',status:'retired',domainElement:UNCLASSIFIED_FILTER})).toEqual(['LEGACY']);
    expect(filtered({domain:'finance',status:'active'})).toEqual(['BP-01','MD-01','MD-02']);
  });
  it('supports Integration Target cascading filters without mixing classifications',()=>{
    const integration:{id:string;content:AssessmentQuestion;position:number;active:boolean}={
      id:'SD-INT-001',active:true,position:5,content:{...base,id:'SD-INT-001',domain:'integration',
        domainElementId:'integration',domainElementName:'Integration',
        processCategoryId:'cross-module',processCategoryName:'Cross-Module Integration',
        subprocessId:'finance-fi',subprocessName:'Finance & Accounting',
        transformationElementId:undefined,transformationElementName:undefined}
    };
    const all=[...rows,integration];
    const choices=getQuestionBankFilterOptions(all,{domain:'integration',domainElement:'integration',category:'cross-module'},classifications,processes,objects);
    expect(choices.activities).toEqual([{value:'finance-fi',label:'Finance & Accounting'}]);
    const matches=filterQuestionBank(all,{...initial,domain:'integration',activity:'finance-fi'},[
      ...domains,{id:'integration',label:'Integration',active:true,description:'',position:2}
    ],processes);
    expect(matches.map(row=>row.id)).toEqual(['SD-INT-001']);
    expect(filterQuestionBank(all,{...initial,domain:'integration',popit:UNCLASSIFIED_FILTER},[
      ...domains,{id:'integration',label:'Integration',active:true,description:'',position:2}
    ],processes).map(row=>row.id)).toEqual(['SD-INT-001']);
  });
  it('searches question wording, Data Object, and category labels',()=>{
    expect(filtered({domain:'finance',search:'bank details'})).toEqual(['MD-01']);
    expect(filtered({domain:'finance',search:'General Ledger'})).toEqual(['MD-02']);
    expect(filtered({domain:'finance',search:'cash management'})).toEqual(['BP-01']);
  });
});
