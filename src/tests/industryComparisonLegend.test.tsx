import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {IndustryComparisonLegend,industryComparisonLegendItems,INDUSTRY_ORGANIZATION_COLOR} from '../components/admin/IndustryComparisonLegend';
import {scoreBand} from '../services/scoringService';

describe('industry comparison chart legend',()=>{
  it('uses exactly the same colors as every displayed peer maturity band, in maturity order',()=>{
    const rows=[4.4,3.7,3.1,2.1,1.2,3.8].map(peerScore=>({peerScore,organizationScore:3}));
    expect(industryComparisonLegendItems(rows)).toEqual([
      ...[1.2,2.1,3.1,3.7,4.4].map(score=>({label:`Industry peers — ${scoreBand(score).label}`,color:scoreBand(score).color})),
      {label:'Selected organization',color:INDUSTRY_ORGANIZATION_COLOR},
    ]);
  });
  it('omits missing or suppressed scores and never invents a black or zero-score peer swatch',()=>{
    expect(industryComparisonLegendItems([{peerScore:null,organizationScore:null}])).toEqual([]);
    expect(industryComparisonLegendItems([{peerScore:null,organizationScore:3}])).toEqual([{label:'Selected organization',color:INDUSTRY_ORGANIZATION_COLOR}]);
    expect(industryComparisonLegendItems([{peerScore:3.7,organizationScore:null}])).toEqual([{label:'Industry peers — Established',color:scoreBand(3.7).color}]);
  });
  it('renders labeled swatches for the actual visible bars without relying on color alone',()=>{
    const html=renderToStaticMarkup(<IndustryComparisonLegend rows={[{peerScore:3.1,organizationScore:2},{peerScore:3.8,organizationScore:3}]}/>);
    for(const score of [3.1,3.8]){
      expect(html).toContain(scoreBand(score).color);
      expect(html).toContain(scoreBand(score).label);
    }
    expect(html).toContain(INDUSTRY_ORGANIZATION_COLOR);
    expect(html).toContain('Selected organization');
    expect(html).toContain('aria-label="Chart legend"');
  });
});
