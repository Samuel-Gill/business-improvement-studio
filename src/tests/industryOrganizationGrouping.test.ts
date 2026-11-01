import {describe,it,expect} from 'vitest';
import {groupIndustryOwners} from '../services/industryOrganizationGrouping';

describe('industry benchmarking: one identity per client organization',()=>{
  it('groups different department logins under their shared organization and does not alter originals',()=>{
    const records=[
      {id:'hr',ownerId:'hr-user',record:{company:{organizationName:'Previous label',industry:'Manufacturing'}}},
      {id:'fi',ownerId:'finance-user',record:{company:{organizationName:'Previous label',industry:'Manufacturing'}}},
      {id:'legacy',ownerId:'legacy-user',record:{company:{organizationName:'Another company',industry:'Manufacturing'}}}
    ];
    const grouped=groupIndustryOwners(records as never,[
      {user_id:'hr-user',organization_id:'acme-id'},
      {user_id:'finance-user',organization_id:'acme-id'}
    ],[{id:'acme-id',name:'Acme Manufacturing'}]);
    expect(grouped.map(row=>row.ownerId)).toEqual([
      'organization:acme-id','organization:acme-id','legacy-user'
    ]);
    expect(new Set(grouped.map(row=>row.ownerId)).size).toBe(2);
    expect(grouped[0].record.company.organizationName).toBe('Acme Manufacturing');
    expect(grouped[1].record.company.organizationName).toBe('Acme Manufacturing');
    expect(grouped[2].record.company.organizationName).toBe('Another company');
    expect(records[0].ownerId).toBe('hr-user');
    expect(records[0].record.company.organizationName).toBe('Previous label');
  });
});
