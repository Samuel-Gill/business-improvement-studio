import {describe,expect,it} from 'vitest';
import {createAssessment} from '../services/assessmentService';
import {buildMaturityInsights} from '../services/maturityAnalytics';
import {groupIndustryOwners} from '../services/industryOrganizationGrouping';
import {DEFAULT_MATURITY_FILTERS,type MaturityAssessment} from '../types/maturity';
import type {AssessmentQuestion} from '../types/assessment';

const question:AssessmentQuestion={
  id:'HR-1',domain:'hr',subcategory:'Planning',question:'Is planning managed?',
  responseType:'maturity',weight:1,quickAssessment:true,detailedAssessment:true,
  required:true,allowComments:true,domainElementId:'business-process',
  domainElementName:'Business Process',processCategoryId:'planning',processCategoryName:'Planning'
};
function submission(ownerId:string,id:string,answer:string,date:string):MaturityAssessment{
  const record=createAssessment({organizationName:`Old label ${ownerId}`,industry:'Old industry',contactPerson:'',contactEmail:'',assessmentType:'detailed',consent:true},'detailed',{},[question]);
  record.id=id;record.stage='submitted';record.submittedAt=`${date}T12:00:00Z`;
  record.reviewStatus='ready';record.answers={'HR-1':{value:answer,updatedAt:record.submittedAt}};
  return {id,ownerId,accountActive:true,record};
}
const membership=[
  {user_id:'company-admin',organization_id:'org-acme'},
  {user_id:'hr-contributor',organization_id:'org-acme'}
];
const companies=[{id:'org-acme',name:'Acme Manufacturing',industry:'Manufacturing'}];

describe('Organization Maturity Insights: organization-level identities',()=>{
  it('counts team logins as one company, while preserving standalone client accounts and snapshots',()=>{
    const snapshots=[submission('company-admin','1','Optimized','2026-10-01'),submission('hr-contributor','2','Not Established','2026-10-02'),submission('standalone','3','Established','2026-10-03')];
    const before=JSON.stringify(snapshots);
    const grouped=groupIndustryOwners(snapshots,membership,companies);
    expect(grouped.map(s=>s.ownerId)).toEqual(['organization:org-acme','organization:org-acme','standalone']);
    expect(grouped[0].record.company).toMatchObject({organizationName:'Acme Manufacturing',industry:'Manufacturing'});
    expect(grouped[2].record.company.organizationName).toBe('Old label standalone');
    expect(JSON.stringify(snapshots)).toBe(before);
    const result=buildMaturityInsights(grouped,{...DEFAULT_MATURITY_FILTERS,mode:'all'});
    expect(result.metric.organizations).toBe(2);
    expect(result.metric.assessments).toBe(3);
    expect(result.organizations).toHaveLength(2);
    expect(result.metric.score).toBe(3.5); // (Acme 5 and 1 average to 3; standalone 4; organization mean 3.5)
  });
  it('selects the latest submission by company, not by team login, while retaining historical drilldowns',()=>{
    const grouped=groupIndustryOwners([
      submission('company-admin','a','Optimized','2026-10-01'),
      submission('hr-contributor','b','Not Established','2026-10-02'),
      submission('standalone','c','Established','2026-10-03')
    ],membership,companies);
    const latest=buildMaturityInsights(grouped,DEFAULT_MATURITY_FILTERS);
    expect(latest.metric.organizations).toBe(2);
    expect(latest.metric.assessments).toBe(2);
    expect(latest.organizations.find(o=>o.id==='organization:org-acme')?.assessmentIds).toEqual(['b']);
    const acme=buildMaturityInsights(grouped,{...DEFAULT_MATURITY_FILTERS,organization:'organization:org-acme'});
    expect(acme.history.map(row=>row.id)).toEqual(['a','b']);
    expect(acme.individualTrend.map(point=>point.id)).toEqual(['a','b']);
    expect(acme.organizations.map(org=>org.label)).toEqual(['Acme Manufacturing']);
    expect(buildMaturityInsights(grouped,{...DEFAULT_MATURITY_FILTERS,industry:'Manufacturing'}).metric.organizations).toBe(1);
    expect(buildMaturityInsights(grouped,{...DEFAULT_MATURITY_FILTERS,industry:'Old industry'}).metric.organizations).toBe(1);
  });
  it('fails closed if a linked account references an unavailable organization',()=>{
    expect(()=>groupIndustryOwners([submission('company-admin','a','Established','2026-10-01')],membership,[])).toThrow(/unavailable organization/i);
  });
});
