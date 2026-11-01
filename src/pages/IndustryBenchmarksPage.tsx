import {Suspense,lazy,useEffect,useMemo,useState} from 'react';
import {Bar,BarChart,CartesianGrid,Cell,Legend,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {Activity,ArrowDownRight,ArrowUpRight,Building2,ChartNoAxesCombined,Eye,EyeOff,Filter,FlaskConical,LockKeyhole,RefreshCw,ShieldCheck,Trash2,TrendingUp} from 'lucide-react';
import {InfoBanner,PageHeading} from '../components/ui/Elements';
import {readMaturityAssessments} from '../services/maturityService';
import {supabase} from '../services/supabaseClient';
import {groupIndustryOwners} from '../services/industryOrganizationGrouping';
import {INDUSTRY_SAMPLE_ASSESSMENTS,INDUSTRY_SAMPLE_ORGANIZATIONS,SAMPLE_DEFAULT_INDUSTRY,SAMPLE_DEFAULT_OWNER} from '../services/industryBenchmarkSample';
import {studioError} from '../services/consultationService';
import {scoreBand} from '../services/scoringService';
import {availableIndustries,buildIndustryBenchmark,DEFAULT_INDUSTRY_FILTERS,industryBenchmarkOptions,MIN_INDUSTRY_PEERS,type BenchmarkRow,type IndustryBenchmarkFilters} from '../services/industryBenchmarkAnalytics';
import type {MaturityAssessment} from '../types/maturity';

const GlobalProcessIntelligence=lazy(()=>import('./GlobalProcessIntelligence').then(module=>({default:module.GlobalProcessIntelligence})));
const showScore=(score:number|null)=>score===null?'Not available':`${score.toFixed(2)} / 5`;
const colorFor=(score:number|null)=>score===null?'#94a3b8':scoreBand(score).color;
const tooltipStyle={background:'var(--chart-tooltip-bg)',color:'var(--chart-tooltip-fg)',border:'1px solid var(--chart-tooltip-border)',borderRadius:12};
const percent=(score:number|null)=>score===null?'—':`${Math.round(score/5*100)}%`;
function Stat({title,score,footnote,icon:Icon,compact}:{title:string;score:number|null;footnote:string;icon:typeof Activity;compact?:boolean}){
  return <div className="panel p-5 relative overflow-hidden min-w-0"><div className="flex items-center justify-between gap-3"><p className="muted text-xs font-semibold uppercase tracking-wider">{title}</p><Icon size={19} className="text-brand-600 dark:text-sky-300" aria-hidden="true"/></div>
    <p className={`font-extrabold mt-3 tabular-nums ${compact?'text-2xl':'text-3xl'}`} style={{color:colorFor(score)}}>{showScore(score)}</p>
    <p className="muted text-xs mt-2 leading-relaxed">{footnote}</p></div>;
}
function ComparisonChart({title,description,rows}:{title:string;description:string;rows:BenchmarkRow[]}){
  const sorted=rows.filter(row=>row.peerScore!==null||row.organizationScore!==null)
    .sort((a,b)=>(a.peerScore??a.organizationScore??5)-(b.peerScore??b.organizationScore??5));
  const shown=sorted.slice(0,14);
  return <section className="panel p-5 sm:p-6 min-w-0 space-y-3"><div><h2 className="text-lg font-bold">{title}</h2><p className="muted text-sm mt-1 leading-relaxed">{description}</p></div>
    {!shown.length?<div className="soft-panel p-6 text-sm muted">No scored data is available for these filters. Peer scores require at least {MIN_INDUSTRY_PEERS} scored organizations per area.</div>:<>
      <div className="w-full" style={{height:Math.max(180,shown.length*50+60)}} role="img" aria-label={`${title}: maturity scores out of five. Exact values, coverage, and suppression are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%"><BarChart layout="vertical" data={shown} margin={{top:5,left:0,right:14,bottom:12}} accessibilityLayer>
          <CartesianGrid stroke="var(--chart-tooltip-border)" strokeDasharray="3 3" horizontal={false}/><XAxis type="number" domain={[0,5]} ticks={[0,1,2,3,4,5]} tick={{fill:'var(--chart-label)',fontSize:11}}/>
          <YAxis type="category" dataKey="label" width={155} tick={{fill:'var(--chart-label)',fontSize:11}} tickFormatter={value=>String(value).length>24?`${String(value).slice(0,22)}…`:String(value)}/>
          <Tooltip contentStyle={tooltipStyle} formatter={value=>[`${Number(value).toFixed(2)} / 5`, 'Maturity']}/>
          <Legend wrapperStyle={{fontSize:12}}/><Bar dataKey="peerScore" name="Industry peers" radius={[0,5,5,0]} maxBarSize={15} isAnimationActive={false}>{shown.map(row=><Cell key={row.id} fill={colorFor(row.peerScore)}/>)}</Bar>
          <Bar dataKey="organizationScore" name="Selected organization" fill="#4688e5" radius={[0,5,5,0]} maxBarSize={15} isAnimationActive={false}/>
        </BarChart></ResponsiveContainer>
      </div>
      {sorted.length>shown.length&&<p className="muted text-xs">Showing {shown.length} of {sorted.length} scored areas. Use the full table for the remaining areas.</p>}
    </>}
    <details><summary className="cursor-pointer text-sm font-semibold text-brand-700 dark:text-sky-300">See exact scores, gaps and coverage</summary>
      <div className="overflow-x-auto mt-3"><table className="w-full text-left text-xs"><thead><tr>{['Area','Industry peers','Organization','Difference','Peer organizations','Peer coverage'].map(h=><th scope="col" className="px-2 py-3 whitespace-nowrap" key={h}>{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-200 dark:divide-slate-700">{rows.map(row=><tr key={row.id}><th scope="row" className="px-2 py-3 min-w-[170px]">{row.label}</th><td className="px-2 py-3">{row.peerScore===null?'Suppressed / unavailable':showScore(row.peerScore)}</td><td className="px-2 py-3">{showScore(row.organizationScore)}</td><td className="px-2 py-3">{row.gap===null?'—':`${row.gap>0?'+':''}${row.gap.toFixed(2)}`}</td><td className="px-2 py-3">{row.peerCount??`< ${MIN_INDUSTRY_PEERS}`}</td><td className="px-2 py-3">{row.peerCoverage===null?'—':`${row.peerCoverage}%`}</td></tr>)}</tbody></table></div>
    </details>
  </section>;
}
export function IndustryBenchmarksPage(){
  const [liveSource,setLiveSource]=useState<MaturityAssessment[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [demoSource,setDemoSource]=useState<MaturityAssessment[]|null>(null),[demoLoading,setDemoLoading]=useState(false);
  const [filters,setFilters]=useState<IndustryBenchmarkFilters>({...DEFAULT_INDUSTRY_FILTERS});
  const [presenting,setPresenting]=useState(false);
  const demoMode=demoSource!==null;
  // Never combine synthetic snapshots with customer data or send them to Supabase.
  const source=demoSource??liveSource;
  const load=async()=>{setLoading(true);setError('');try{
    const snapshots=await readMaturityAssessments();
    if(!supabase)throw new Error('Secure Supabase access is required.');
    const [memberRows,organizationRows]=await Promise.all([
      supabase.from('organization_memberships').select('user_id,organization_id'),
      supabase.from('client_organizations').select('id,name')
    ]);
    if(memberRows.error||organizationRows.error)throw new Error('Could not verify company memberships for privacy-safe peer grouping.');
    setLiveSource(groupIndustryOwners(snapshots,memberRows.data||[],organizationRows.data||[]));
  }catch(e){setError(studioError(e,'Unable to load industry benchmarks.'));setLiveSource([]);}finally{setLoading(false);}};
  useEffect(()=>{void load();},[]);
  const loadSample=async()=>{
    setDemoLoading(true);
    try{
      const {createIndustryBenchmarkSample}=await import('../services/industryBenchmarkSample');
      setDemoSource(createIndustryBenchmarkSample());
      setFilters({...DEFAULT_INDUSTRY_FILTERS,industry:SAMPLE_DEFAULT_INDUSTRY,organization:SAMPLE_DEFAULT_OWNER});
    }catch(e){setError(studioError(e,'Unable to load bundled sample data.'));}
    finally{setDemoLoading(false);}
  };
  const clearSample=()=>{
    setDemoSource(null);
    setFilters({...DEFAULT_INDUSTRY_FILTERS});
    // An earlier live request may have failed (including CORS errors); retry it.
    if(error)void load();
  };
  const industries=useMemo(()=>availableIndustries(source),[source]);
  const taxonomy=useMemo(()=>industryBenchmarkOptions(source,filters.industry,filters.domain,filters.domainElement),[source,filters.industry,filters.domain,filters.domainElement]);
  const organizations=useMemo(()=>{
    const values=new Map<string,{id:string;label:string}>();
    for(const entry of source)if(entry.record.stage==='submitted'&&entry.record.reviewStatus==='ready'&&
        entry.record.company.industry?.trim().toLowerCase()===filters.industry.trim().toLowerCase()){
      values.set(entry.ownerId,{id:entry.ownerId,label:entry.record.company.organizationName||'Unnamed organization'});
    }
    return [...values.values()].sort((a,b)=>a.label.localeCompare(b.label));
  },[source,filters.industry]);
  const selectedOrganization=organizations.find(org=>org.id===filters.organization);
  const results=useMemo(()=>buildIndustryBenchmark(source,filters),[source,filters]);
  const change=(key:keyof IndustryBenchmarkFilters,value:string)=>setFilters(prev=>({...prev,[key]:value,
    ...(key==='industry'?{organization:'',domain:'',domainElement:'',processCategory:''}:{}),
    ...(key==='domain'?{domainElement:'',processCategory:''}:{}),
    ...(key==='domainElement'?{processCategory:''}:{})}));
  const select=(label:string,key:keyof IndustryBenchmarkFilters,choices:{id:string;label:string}[],empty:string)=>
    <label className="field-label text-sm" key={key}>{label}<select className="input mt-2" value={filters[key]} onChange={event=>change(key,event.target.value)}>
      <option value="">{empty}</option>{choices.map(item=><option value={item.id} key={item.id}>{item.label}</option>)}
    </select></label>;
  const periods=results.trend.filter(point=>point.peerScore!==null||point.organizationScore!==null);
  const flagged=results.processes.filter(item=>item.gap!==null).sort((a,b)=>(a.gap??0)-(b.gap??0));
  const focus=flagged[0];
  return <div className="space-y-6">
    <PageHeading eyebrow={demoMode?'ADMIN / SYNTHETIC DEMO':'ADMIN / CONFIDENTIAL BENCHMARKING'} title="Industry Performance Insights" description="Present industry maturity, performance gaps and progress without revealing other client organizations."
      action={<div className="flex flex-wrap gap-2">
        {!presenting&&<>
          <button className="btn-secondary" type="button" disabled={demoMode||demoLoading} onClick={()=>void loadSample()}><FlaskConical size={16}/>{demoLoading?'Loading sample…':'Load Sample Data'}</button>
          <button className="btn-secondary" type="button" disabled={!demoMode} onClick={clearSample}><Trash2 size={16}/>Clear Sample Data</button>
        </>}
        <button className="btn-secondary" type="button" onClick={()=>setPresenting(p=>!p)}>{presenting?<EyeOff size={16}/>:<Eye size={16}/>} {presenting?'Exit presentation view':'Presentation view'}</button>
        {!presenting&&<button type="button" className="btn-secondary" disabled={loading||demoMode} onClick={()=>void load()}><RefreshCw size={16} className={loading?'animate-spin':''}/>Refresh live</button>}
      </div>}/>
    {demoMode&&<div role="status" className="rounded-2xl border-2 border-amber-400/80 bg-amber-50 text-amber-950 dark:bg-amber-950/45 dark:text-amber-100 dark:border-amber-500 px-5 py-4 flex gap-3 items-start shadow-sm">
      <FlaskConical size={23} aria-hidden="true" className="shrink-0 mt-0.5"/>
      <div><p className="font-extrabold tracking-wide">SAMPLE DATA ACTIVE — ILLUSTRATIVE RESULTS ONLY</p>
        <p className="text-sm mt-1 leading-relaxed">All {INDUSTRY_SAMPLE_ASSESSMENTS} simulated assessments from {INDUSTRY_SAMPLE_ORGANIZATIONS} fictional organizations are loaded from a bundled file in this browser view only. These are not real industry benchmarks. No sample data is sent to, stored in, or combined with your Supabase records.</p>
      </div>
    </div>}
    <div className="rounded-2xl bg-gradient-to-br from-[#122c48] via-[#174b65] to-[#127f82] text-white p-6 sm:p-8 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="max-w-2xl"><p className="text-xs uppercase tracking-[.19em] text-teal-100 font-semibold">Industry intelligence / TSG assessment</p><h2 className="text-2xl sm:text-3xl font-extrabold mt-2">{filters.industry||'Industry benchmarking'}</h2><p className="text-slate-100 text-sm mt-3 leading-relaxed">{selectedOrganization?`${selectedOrganization.label} compared with independent industry peers`:'Explore an anonymous industry cohort or select an organization for a private comparison.'}</p></div><span className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 border border-white/25 text-xs font-semibold"><ShieldCheck size={16}/> Anonymous peer statistics</span></div>
      <div className="mt-6 flex flex-wrap gap-3 text-xs text-white/85"><span className="rounded-full bg-white/10 px-3 py-2">{demoMode?'Simulated released assessments':'Reviewed & released assessments'}</span><span className="rounded-full bg-white/10 px-3 py-2">Equal weight per organization</span><span className="rounded-full bg-white/10 px-3 py-2">Minimum {MIN_INDUSTRY_PEERS} scored peers</span></div>
    </div>
    {error&&!demoMode&&<div role="alert"><InfoBanner tone="warning">{error}</InfoBanner></div>}
    {!presenting&&<section className="panel p-5 sm:p-6 space-y-4" aria-label="Industry benchmark filters"><div className="flex justify-between gap-4 items-center"><h2 className="font-bold inline-flex gap-2 items-center"><Filter size={18}/>Configure your comparison</h2><button className="text-sm font-semibold text-brand-700 dark:text-sky-300" onClick={()=>setFilters({...DEFAULT_INDUSTRY_FILTERS})}>Reset</button></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {select('Industry','industry',industries.map(name=>({id:name,label:name})),'Choose an industry')}
        {select('Organization (optional)','organization',organizations,'Industry average only')}
        {select('Assessment domain','domain',taxonomy.domain,'All domains')}
        {select('Domain element','domainElement',taxonomy.domainElement,'All elements')}
        {select('Business process / Master Data area','processCategory',taxonomy.processCategory,'All processes and areas')}
        <label className="field-label text-sm">Trend interval<select className="input mt-2" value={filters.period} onChange={event=>change('period',event.target.value)}><option value="quarter">Quarterly</option><option value="month">Monthly</option></select></label>
        <label className="field-label text-sm">Submitted from<input className="input mt-2" type="date" value={filters.from} onChange={event=>change('from',event.target.value)}/></label>
        <label className="field-label text-sm">Submitted through<input className="input mt-2" type="date" value={filters.to} onChange={event=>change('to',event.target.value)}/></label>
      </div>
      <p className="muted text-xs leading-relaxed">Select an organization before sharing your screen, then turn on Presentation view to hide the organization picker and filters. Only its name is displayed; other organization names are never shown in charts or tables.</p>
    </section>}
    {presenting&&<div className="panel p-4 flex flex-wrap gap-3 items-center text-sm"><Eye size={17} className="text-brand-600"/><strong>Presentation view</strong><span className="muted">{filters.industry||'No industry selected'} · {selectedOrganization?.label||'Industry-wide'} · {filters.domain||'All domains'} · {filters.from||'All dates'} – {filters.to||'Today'}</span></div>}
    <Suspense fallback={<div className="panel p-5 muted text-sm">Loading optional global intelligence module…</div>}><GlobalProcessIntelligence domain={filters.domain} processCategory={filters.processCategory} industry={filters.industry} presenting={presenting} demoMode={demoMode}/></Suspense>
    {loading&&!demoMode?<div role="status" className="panel p-8 muted">Loading secure, released assessment snapshots…</div>:
      !filters.industry?<div className="panel p-10 text-center"><Building2 size={38} className="mx-auto text-brand-600"/><h2 className="font-bold text-xl mt-3">Select an industry to begin</h2><p className="muted text-sm mt-2">Choose an industry with released submissions, or use Load Sample Data to explore the dashboard with fictional records.</p></div>:
      filters.from&&filters.to&&filters.from>filters.to?<InfoBanner tone="warning">The start date cannot be after the end date.</InfoBanner>:
      error&&!demoMode?<div className="panel p-8 muted">Insights are unavailable until the secure request succeeds.</div>:<>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <Stat title="Industry maturity" score={results.industryScore} icon={ChartNoAxesCombined} footnote={results.hasEnoughPeers?`${percent(results.industryScore)} of scale maximum · ${scoreBand(results.industryScore).label}`:`At least ${MIN_INDUSTRY_PEERS} scored peer organizations required`}/>
          <Stat title="Selected organization" score={results.organizationScore} icon={Building2} footnote={selectedOrganization&&results.organizationScore!==null?`${percent(results.organizationScore)} of scale maximum · ${scoreBand(results.organizationScore).label}`:selectedOrganization?'No scored responses for this selection':'Choose an organization for comparison'}/>
          <div className="panel p-5"><div className="flex justify-between gap-2"><p className="muted text-xs font-semibold uppercase tracking-wider">Gap vs industry</p>{results.gap===null?null:results.gap>=0?<ArrowUpRight size={19} className="text-emerald-600"/>:<ArrowDownRight size={19} className="text-amber-600"/>}</div><p className={`mt-3 text-3xl font-extrabold tabular-nums ${results.gap===null?'muted':results.gap>=0?'text-emerald-600 dark:text-emerald-300':'text-rose-600 dark:text-rose-300'}`}>{results.gap===null?'—':`${results.gap>0?'+':''}${results.gap.toFixed(2)}`}</p><p className="muted text-xs mt-2">{results.gap===null?'Requires a selected organization and reportable peers':'Maturity points on the 1–5 scale'}</p></div>
          <div className="panel p-5"><div className="flex justify-between"><p className="muted text-xs font-semibold uppercase tracking-wider">Benchmark sample</p><LockKeyhole size={19} className="text-brand-600 dark:text-sky-300"/></div><p className="mt-3 text-3xl font-extrabold tabular-nums">{results.peerCount??'Private'}</p><p className="muted text-xs mt-2">{results.peerCount===null?`Fewer than ${MIN_INDUSTRY_PEERS} scored peers or no data`:`Independent peer organizations · ${results.industryCoverage}% score coverage`}</p></div>
        </div>
        {!results.hasEnoughPeers&&<InfoBanner tone="warning">Industry averages are withheld unless at least {MIN_INDUSTRY_PEERS} distinct organizations besides the selected organization have scored, released assessments. This prevents small-cohort disclosure. You can still view the selected organization's own scores.</InfoBanner>}
        {results.questionnaires!==null&&results.questionnaires>1&&<InfoBanner>Peer questionnaires differ across organizations or historical versions. Comparisons are directional; different question coverage and weights can affect scores. Use the coverage information before drawing conclusions.</InfoBanner>}
        <div className="grid xl:grid-cols-2 gap-5">
          <ComparisonChart title={filters.domain?'Domain element comparison':'Industry performance by domain'} description="Scored industry peers versus the selected organization. Every cohort is suppressed independently when the peer threshold is not met." rows={filters.domain?results.elements:results.domains}/>
          <section className="panel p-5 sm:p-6 min-w-0"><div className="flex gap-2 items-center"><TrendingUp className="text-brand-600 dark:text-sky-300" size={21}/><h2 className="font-bold text-lg">Industry performance trend</h2></div><p className="muted text-sm mt-2">Released assessments by submission {filters.period}. Each period independently needs {MIN_INDUSTRY_PEERS} scored peer organizations; organization membership may change across periods.</p>
            {!periods.length?<div className="soft-panel p-6 text-sm muted mt-4">No reportable trend yet for this selection.</div>:<div className="w-full mt-5" style={{height:290}} role="img" aria-label="Industry and selected organization maturity trends on a 1 to 5 scale"><ResponsiveContainer width="100%" height="100%"><LineChart data={results.trend} margin={{left:-12,right:16,top:5,bottom:5}} accessibilityLayer>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-tooltip-border)"/><XAxis dataKey="period" tick={{fontSize:11,fill:'var(--chart-label)'}}/><YAxis domain={[1,5]} ticks={[1,2,3,4,5]} tick={{fontSize:11,fill:'var(--chart-label)'}}/>
              <Tooltip contentStyle={tooltipStyle} formatter={value=>[`${Number(value).toFixed(2)} / 5`,'Maturity']}/><Legend wrapperStyle={{fontSize:12}}/>
              <Line type="monotone" dataKey="peerScore" name="Industry peers" stroke="#218d85" strokeWidth={3} dot={{r:4}} connectNulls={false} isAnimationActive={false}/>
              <Line type="monotone" dataKey="organizationScore" name="Selected organization" stroke="#4688e5" strokeWidth={3} dot={{r:4}} connectNulls={false} isAnimationActive={false}/>
            </LineChart></ResponsiveContainer></div>}
            <p className="muted text-xs mt-3">Missing points indicate insufficient peer sample or no score, not zero maturity. A rising industry trend may reflect changes in cohort membership.</p>
          </section>
        </div>
        <ComparisonChart title="Process and functional strengths" description="Compare Business Processes and Master Data areas. Select a domain above to narrow the list; unscored and suppressed peer groups are never shown as zero." rows={results.processes}/>
        <section className="grid md:grid-cols-2 gap-4"><div className="panel p-5 sm:p-6"><h2 className="font-bold text-lg">Where to focus next</h2>{focus?<><div className="mt-3 flex gap-2 items-start"><Activity size={19} className="text-amber-600 mt-1 shrink-0"/><div><p className="font-semibold">{focus.label}</p><p className="muted text-sm mt-1">{focus.gap!<0?`${Math.abs(focus.gap!).toFixed(2)} points behind the industry benchmark`:`${focus.gap!.toFixed(2)} points above the industry benchmark`}. Use the process score and supporting assessment answers to plan targeted improvements.</p></div></div></>:<p className="muted text-sm mt-3">Select an organization and an industry with reportable scores to identify measurable gaps. No conclusions are generated from suppressed benchmarks.</p>}</div>
          <div className="panel p-5 sm:p-6"><h2 className="font-bold text-lg flex gap-2 items-center"><ShieldCheck size={20} className="text-brand-600"/>How this benchmark is calculated</h2><p className="muted text-sm mt-3 leading-relaxed">{demoMode?'Demo mode uses fictional submitted and released assessments from a local sample file. These scores are illustrative and must not be presented as real market research.':'Only real, released, submitted assessments are included.'} The latest relevant questionnaire per organization is used. Existing question weights, reverse scoring, and domain weights are preserved. Unknown, Not Applicable, and unanswered items are not assigned zero scores.</p><p className="muted text-sm mt-3 leading-relaxed">The selected organization is excluded from every peer average. Averages and trends for fewer than {MIN_INDUSTRY_PEERS} scored peer organizations are suppressed. Results are descriptive, not statistical estimates of an entire industry's performance.</p></div></section>
      </>}
  </div>;
}
