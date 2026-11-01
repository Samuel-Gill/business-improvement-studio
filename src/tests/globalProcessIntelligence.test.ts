import {describe,it,expect} from 'vitest';
import {filterGlobalObservations,globalMetricGroups,type GlobalObservation} from '../services/globalBenchmarks';
import {parseWorldBank,parseBls} from '../../supabase/functions/_shared/global-benchmark-data';

const observation=(key:string,domain_id:string,period='2024'):GlobalObservation=>({
  id:1,provider:'world_bank',metric_key:key,metric_label:key,domain_id,geographic_code:'USA',geographic_label:'United States',
  mapping_note:'External context only',measurement_unit:'%',observation_period:period,observation_value:55,source_period_date:period+'-01-01',
  source_published_at:null,source_url:'https://data.worldbank.org/indicator/IT.NET.USER.ZS',first_seen_at:'2026-01-01',last_changed_at:'2026-01-01',last_verified_at:'2026-01-01'
});
describe('external global benchmarking never fabricates or overstates evidence',()=>{
  it('accepts only numeric year observations from the World Bank',()=>{
    expect(parseWorldBank([{},[{date:'2023',value:21},{date:'2024',value:null},{date:'2025',value:'99'},{date:'2026',value:23}]]))
      .toEqual([{period:'2023',periodDate:'2023-01-01',value:21},{period:'2026',periodDate:'2026-01-01',value:23}]);
    expect(()=>parseWorldBank({something:'else'})).toThrow();
  });
  it('accepts only requested BLS quarterly series and numerical values',()=>{
    expect(parseBls({status:'REQUEST_SUCCEEDED',Results:{series:[{seriesID:'PRS85006092',data:[{year:'2025',period:'Q2',value:'2.6'},{year:'2025',period:'M02',value:'3.0'},{year:'2026',period:'Q1',value:'-'}]}]}},'PRS85006092'))
      .toEqual([{period:'2025 Q2',value:2.6,periodDate:'2025-04-01'}]);
    expect(()=>parseBls({status:'REQUEST_FAILED'},'PRS85006092')).toThrow();
  });
  it('never maps an unrelated process just because it is in the same domain',()=>{
    const data=[observation('logistics_lpi','sales-distribution'),observation('internet_access','technology')];
    expect(filterGlobalObservations(data,{domain:'sales-distribution',processCategory:'Sales pricing approvals',geography:'USA'})).toEqual([]);
    expect(filterGlobalObservations(data,{domain:'sales-distribution',processCategory:'Outbound shipping',geography:'USA'})).toHaveLength(1);
    expect(filterGlobalObservations(data,{domain:'technology',processCategory:'Network connectivity',geography:'WLD'})).toEqual([]);
  });
  it('does not merge geographies or different metric units into a trend',()=>{
    const a=observation('internet_access','technology','2025');
    const b={...observation('internet_access','technology','2023'),id:2,geographic_code:'WLD'};
    const c={...observation('unemployment','hr','2024'),id:3};
    expect(globalMetricGroups([a,b,c])).toHaveLength(3);
  });
});

import {groupIndustryOwners} from '../services/industryOrganizationGrouping';
it('counts company-linked contributors as one peer identity without altering stored data',()=>{
  const raw=[{id:'old-hr',ownerId:'team-hr',record:{company:{organizationName:'Old name',industry:'Manufacturing'}}},{id:'old-finance',ownerId:'team-finance',record:{company:{organizationName:'Old name',industry:'Manufacturing'}}}];
  const grouped=groupIndustryOwners(raw as never,[{user_id:'team-hr',organization_id:'company-id'},{user_id:'team-finance',organization_id:'company-id'}],[{id:'company-id',name:'Acme'}]);
  expect(new Set(grouped.map(v=>v.ownerId)).size).toBe(1);
  expect(raw[0].ownerId).toBe('team-hr');
  expect(grouped[0].record.company.organizationName).toBe('Acme');
});
