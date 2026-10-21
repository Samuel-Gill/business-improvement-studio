import {describe,expect,it} from 'vitest';
import data from '../../data/finance_master_data_source.json';
import {createAssessment} from '../services/assessmentService';
import {buildMaturityInsights,dimensionValue,maturityFilterOptions,questionMatches,UNCLASSIFIED} from '../services/maturityAnalytics';
import {DEFAULT_MATURITY_FILTERS} from '../types/maturity';
import type {AssessmentQuestion} from '../types/assessment';

const item=data.items[0];
const question:AssessmentQuestion={
  id:item.id,domain:'finance',subcategory:item.area,question:item.question,
  responseType:'maturity',weight:1,quickAssessment:false,detailedAssessment:true,
  required:true,allowComments:true,notApplicableAllowed:true,
  processTypeId:'support',processCategoryId:item.areaId,processCategoryName:item.area,
  domainElementId:'master-data',domainElementName:'Master Data',
  dataObjectId:item.objectId,dataObjectName:item.dataObject,
  transformationElementId:'information',transformationElementName:'Information'
};
const company={organizationName:'Example',industry:'Services',contactPerson:'',contactEmail:'',assessmentType:'detailed' as const,consent:true};

describe('Finance Master Data question import',()=>{
  it('maps the original 40 Data Objects to exactly 13 areas',()=>{
    expect(data.items).toHaveLength(40);
    expect(new Set(data.items.map(row=>row.areaId)).size).toBe(13);
    expect(new Set(data.items.map(row=>row.objectId)).size).toBe(40);
    expect(data.items.every(row=>row.popit==='information')).toBe(true);
  });
  it('preserves data object and area names in frozen assessment snapshots',()=>{
    const assessment=createAssessment(company,'detailed',{},[question],['finance']);
    expect(assessment.questionSnapshot[0]).toMatchObject({
      domain:'finance',domainElementId:'master-data',processCategoryName:'General Ledger',
      dataObjectId:item.objectId,dataObjectName:item.dataObject,transformationElementId:'information'
    });
  });
  it('adds a Data Object filter while leaving other classifications independent',()=>{
    expect(dimensionValue(question,'dataObject')).toBe(item.objectId);
    expect(questionMatches(question,{...DEFAULT_MATURITY_FILTERS,dataObject:item.objectId})).toBe(true);
    expect(questionMatches(question,{...DEFAULT_MATURITY_FILTERS,dataObject:'different'})).toBe(false);
    expect(questionMatches(question,{...DEFAULT_MATURITY_FILTERS,domainElement:'business-process'})).toBe(false);
    expect(dimensionValue({...question,dataObjectId:undefined,dataObjectName:undefined},'dataObject')).toBe(UNCLASSIFIED);
  });
  it('uses historical snapshots for Data Object maturity insights',()=>{
    const record=createAssessment(company,'detailed',{},[question],['finance']);
    record.stage='submitted';record.submittedAt='2026-10-20T00:00:00Z';
    record.answers={[item.id]:{value:'Established',updatedAt:record.submittedAt}};
    const assessment={id:record.id,ownerId:'owner',accountActive:true,record};
    const options=maturityFilterOptions([assessment],'finance');
    expect(options.dataObject).toContainEqual({id:item.objectId,label:item.dataObject});
    const insights=buildMaturityInsights([assessment],{...DEFAULT_MATURITY_FILTERS,dataObject:item.objectId});
    expect(insights.metric.score).toBe(4);
    expect(insights.dataObjects[0].label).toBe(item.dataObject);
  });
});
