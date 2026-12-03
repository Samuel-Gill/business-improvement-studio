import {scoreBand} from '../../services/scoringService';
import type {BenchmarkRow} from '../../services/industryBenchmarkAnalytics';

export const INDUSTRY_ORGANIZATION_COLOR='#4688e5';
type LegendRow=Pick<BenchmarkRow,'peerScore'|'organizationScore'>;

/** Peer bars are colored by maturity, not by a single series color. */
export function industryComparisonLegendItems(rows:readonly LegendRow[]){
  const bands=new Map<string,{label:string;color:string}>();
  const scores=rows.flatMap(row=>row.peerScore===null?[]:[row.peerScore]).sort((a,b)=>a-b);
  for(const score of scores){
    const band=scoreBand(score);
    bands.set(band.label,{label:`Industry peers — ${band.label}`,color:band.color});
  }
  const items=[...bands.values()];
  if(rows.some(row=>row.organizationScore!==null)){
    items.push({label:'Selected organization',color:INDUSTRY_ORGANIZATION_COLOR});
  }
  return items;
}

export function IndustryComparisonLegend({rows}:{rows:readonly LegendRow[]}){
  const items=industryComparisonLegendItems(rows);
  if(!items.length)return null;
  return <ul aria-label="Chart legend" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs" style={{color:'var(--chart-label)'}}>
    {items.map(item=><li key={item.label} className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="w-3 h-3 rounded-sm shrink-0" style={{backgroundColor:item.color}}/>
      <span>{item.label}</span>
    </li>)}
  </ul>;
}
