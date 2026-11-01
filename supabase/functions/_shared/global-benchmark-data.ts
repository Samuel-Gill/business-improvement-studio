/** Pure parsers for official, untrusted API responses. Never fabricate missing values. */
export type ExternalPoint={period:string;value:number;periodDate:string|null};
export function parseWorldBank(payload:unknown,expectedIndicator?:string,expectedGeography?:string):ExternalPoint[]{
  if(!Array.isArray(payload)||!Array.isArray(payload[1]))throw new Error('World Bank response did not contain an observations array');
  const points:ExternalPoint[]=[];
  for(const raw of payload[1]){
    if(!raw||typeof raw!=='object')continue;
    const item=raw as Record<string,unknown>;
    if(!/^\d{4}$/.test(String(item.date)))continue;
    if(expectedIndicator&&(item.indicator as {id?:string}|undefined)?.id&& (item.indicator as {id?:string}).id!==expectedIndicator)continue;
    if(expectedGeography&&typeof item.countryiso3code==='string'&&item.countryiso3code&&item.countryiso3code!==expectedGeography)continue;
    if(typeof item.value!=='number'||!Number.isFinite(item.value))continue;
    points.push({period:String(item.date),value:item.value,periodDate:`${String(item.date)}-01-01`});
  }
  return points;
}
export function parseBls(payload:unknown,seriesId:string):ExternalPoint[]{
  if(!payload||typeof payload!=='object')throw new Error('BLS returned an invalid document');
  const response=payload as Record<string,unknown>;
  if(response.status!=='REQUEST_SUCCEEDED')throw new Error('BLS API did not return REQUEST_SUCCEEDED');
  const series=(response.Results as {series?:Array<{seriesID:string;data?:unknown[]}>}|undefined)?.series;
  const matching=series?.find(item=>item.seriesID===seriesId);
  if(!matching||!Array.isArray(matching.data))throw new Error('BLS series was not returned');
  const points:ExternalPoint[]=[];
  for(const entry of matching.data){
    if(!entry||typeof entry!=='object')continue;
    const item=entry as Record<string,unknown>,year=String(item.year),period=String(item.period);
    if(!/^\d{4}$/.test(year)||!/^Q[1-4]$/.test(period))continue;
    if(typeof item.value==='string'&&!item.value.trim())continue;
    const value=Number(item.value);
    if(typeof item.value!=='string'&&typeof item.value!=='number')continue;
    if(!Number.isFinite(value))continue;
    const month=(Number(period[1])-1)*3+1;
    points.push({period:`${year} ${period}`,value,periodDate:`${year}-${String(month).padStart(2,'0')}-01`});
  }
  return points;
}
/** OECD SDMX CSV format is source-specific: reject ambiguous/mismapped series, never guess columns. */
export function parseOecdCsv(csv:string):ExternalPoint[]{
  // A verified OECD dataflow adapter is intentionally not enabled until its dimensions
  // and licensing rules are tested. A permissive CSV parser would mislabel series.
  if(!csv)throw new Error('No OECD dataset supplied');
  throw new Error('OECD dataset mapping not configured; no values imported');
}
