import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {DomainRadar} from '../components/charts/AssessmentCharts';
import type {DomainScore,ScoreResult} from '../types/assessment';

function fixture(scores: Array<[string,number|null]>):ScoreResult {
  const domains:DomainScore[]=scores.map(([domain,score])=>({
    domain,score,answered:1,available:1,coverage:score===null?0:100,subcategories:[]
  }));
  return {
    domains,overall:null,percent:null,classification:{label:'Needs Improvement',color:'#7c8da2'},
    answered:0,unanswered:0,total:0,completion:0,scoredCount:domains.filter(d=>d.score!==null).length,
    evidenceConfidence:'Limited',riskDistribution:{Critical:0,High:0,Medium:0,Low:0},highRisk:[],strongDomains:[]
  };
}

describe('adaptive assessed capabilities',()=>{
  it('renders an informative state instead of an empty radar if nothing was scored',()=>{
    const html=renderToStaticMarkup(<DomainRadar data={fixture([['finance',null],['hr',null]])}/>);
    expect(html).toContain('No scored responses yet');
    expect(html).not.toContain('0.00');
    expect(html).not.toContain('Business capability radar');
  });

  it('shows a single scored area as a maturity card',()=>{
    const html=renderToStaticMarkup(<DomainRadar data={fixture([['finance',2.6]])}/>);
    expect(html).toContain('Finance &amp; Accounting');
    expect(html).toContain('2.60');
    expect(html).toContain('Needs Improvement');
    expect(html).toContain('progressbar');
  });

  it('compares exactly two scored areas with their proper names and no placeholder radar',()=>{
    const html=renderToStaticMarkup(<DomainRadar data={fixture([['finance',2.6],['hr',3.82]])}/>);
    expect(html).toContain('Finance &amp; Accounting');
    expect(html).toContain('People &amp; Organization');
    expect(html).toContain('3.82');
    expect(html).toContain('higher response-derived maturity score');
    expect(html).not.toContain('Business capability radar');
  });

  it('omits an unscored area from the low-domain summary without treating it as zero',()=>{
    const html=renderToStaticMarkup(<DomainRadar data={fixture([['finance',2.6],['hr',3.82],['legal',null]])}/>);
    expect(html).toContain('not shown as zero');
    expect(html).not.toContain('0.00');
  });

  it('keeps the radar for three scored domains even if a fourth is unscored',()=>{
    const html=renderToStaticMarkup(<DomainRadar data={fixture([['finance',2.6],['hr',3.82],['legal',3.5],['technology',null]])}/>);
    expect(html).toContain('Business capability radar');
    expect(html).toContain('omitted because no scored responses');
    expect(html).not.toContain('No scored responses yet');
  });

  it('uses an assessment snapshot label for a custom domain',()=>{
    const html=renderToStaticMarkup(<DomainRadar data={fixture([['custom-domain',4.2]])} domainNames={{'custom-domain':'Customer Experience & Service Quality'}}/>);
    expect(html).toContain('Customer Experience &amp; Service Quality');
  });
});
