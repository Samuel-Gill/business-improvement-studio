import {useCallback,useEffect,useMemo,useState} from 'react';
import {Activity,BookOpen,CalendarClock,CheckCircle2,Database,ExternalLink,Globe2,Info,RefreshCw,ShieldAlert,ShieldCheck,SlidersHorizontal,TrendingUp} from 'lucide-react';
import {CartesianGrid,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {InfoBanner} from '../components/ui/Elements';
import {filterGlobalObservations,globalMetricGroups,readGlobalObservations,readGlobalRefreshRuns,readGlobalSettings,triggerGlobalRefresh,updateGlobalSettings,
  type GlobalBenchmarkSettings,type GlobalObservation,type GlobalRun} from '../services/globalBenchmarks';

const stamp=(s:string|null)=>s?new Date(s).toLocaleString():'Not available';
const providerLabel=(provider:string)=>provider==='world_bank'?'World Bank':provider==='bls'?'U.S. Bureau of Labor Statistics':'OECD';
const trustedLink=(value:string)=>{try{const u=new URL(value);return u.protocol==='https:'&&['data.worldbank.org','api.worldbank.org','www.bls.gov','api.bls.gov','www.oecd.org','sdmx.oecd.org'].includes(u.hostname)?u.href:null;}catch{return null;}};
const toValue=(observation:GlobalObservation)=>Number(observation.observation_value);
export function GlobalProcessIntelligence({domain,processCategory,industry,presenting,demoMode}:{domain:string;processCategory:string;industry:string;presenting:boolean;demoMode:boolean}){
  const [settings,setSettings]=useState<GlobalBenchmarkSettings|null>(null);
  const [observations,setObservations]=useState<GlobalObservation[]>([]);
  const [runs,setRuns]=useState<GlobalRun[]>([]);
  const [geography,setGeography]=useState('USA');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [activeMetric,setActiveMetric]=useState('');
  const [showControls,setShowControls]=useState(false);
  const load=useCallback(async()=>{
    try{
      const configuration=await readGlobalSettings();setSettings(configuration);
      if(configuration.enabled){const [data,log]=await Promise.all([readGlobalObservations(),readGlobalRefreshRuns()]);setObservations(data);setRuns(log);}
      else{setObservations([]);setRuns([]);}
      setError('');
    }catch(e){setError(e instanceof Error?e.message:'Could not load global indicators.');}
  },[]);
  useEffect(()=>{void load();},[load]);
  const save=async(changes:Parameters<typeof updateGlobalSettings>[0])=>{
    setBusy(true);setMessage('');setError('');
    try{await updateGlobalSettings(changes);await load();setMessage('Settings saved. Scheduled refresh respects the selected frequency.');}
    catch(e){setError(e instanceof Error?e.message:'Unable to save settings.');}
    finally{setBusy(false);}
  };
  const refresh=async()=>{
    setBusy(true);setError('');setMessage('');
    try{
      const result=await triggerGlobalRefresh();await load();
      setMessage(result.skipped?`Refresh skipped: ${result.reason||'Not due'}`:`${result.status||'Refresh finished'} · ${result.observations_checked??0} source observations checked${result.errors?.length?` · ${result.errors.length} provider warnings`:''}`);
    }catch(e){setError(e instanceof Error?e.message:'Unable to refresh external data.');}
    finally{setBusy(false);}
  };
  const matching=useMemo(()=>filterGlobalObservations(observations,{domain,processCategory,geography}),[observations,domain,processCategory,geography]);
  const groups=useMemo(()=>globalMetricGroups(matching),[matching]);
  const chosen=groups.find(g=>g.id===activeMetric)||groups[0];
  const points=chosen?.points||[];
  const latest=points.at(-1),earliest=points.length>1?points.at(-2):undefined;
  const difference=latest&&earliest?toValue(latest)-toValue(earliest):null;
  const chart=points.slice(-12).map(p=>({period:p.observation_period,value:toValue(p)}));
  if(demoMode)return <section className="panel p-5 sm:p-6" aria-label="Global Process Intelligence"><h2 className="font-bold flex gap-2 items-center"><Globe2 size={20}/>Global Process Intelligence</h2><p className="muted text-sm mt-2">Unavailable during synthetic demo mode. Clear Sample Data to view independently verified external observations. Demonstration scores are never mixed with real sources.</p></section>;
  return <section className="panel p-5 sm:p-6 space-y-5" aria-label="Global Process Intelligence">
    <div className="flex flex-wrap gap-3 justify-between items-start"><div className="flex gap-3"><span className="rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300 p-3 shrink-0"><Globe2 size={24}/></span><div><p className="text-xs tracking-wider uppercase font-bold text-violet-600 dark:text-violet-300">Level 3 · Official external data</p><h2 className="font-extrabold text-xl mt-1">Global Process Intelligence</h2><p className="muted text-sm mt-1 max-w-3xl">Third perspective beside selected-company and TSG industry maturity. Published contextual KPIs, not a global 1–5 maturity rating.</p></div></div>
      {!presenting&&<button type="button" className="btn-secondary" onClick={()=>setShowControls(v=>!v)}><SlidersHorizontal size={16}/>{showControls?'Hide settings':'Global settings'}</button>}
    </div>
    {error&&<InfoBanner tone="warning">{error}</InfoBanner>}
    {message&&!presenting&&<p role="status" className="text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={16} className="inline mr-2"/>{message}</p>}
    {!settings&&!error&&<p className="muted text-sm">Loading global benchmark configuration…</p>}
    {settings&&!presenting&&showControls&&<div className="soft-panel p-4 sm:p-5 space-y-4" aria-label="Global benchmark administrator settings">
      <div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold flex items-center gap-2"><ShieldCheck size={17}/>Admin control panel</h3><p className="muted text-xs mt-1">Settings affect external fetching only. TSG assessments and reports are untouched.</p></div><label className="inline-flex gap-2 items-center text-sm font-semibold"><input type="checkbox" checked={settings.enabled} disabled={busy} onChange={e=>void save({enabled:e.target.checked})}/>Enable global module</label></div>
      <div className="grid sm:grid-cols-3 gap-4 items-end">
        <label className="field-label">Refresh schedule<select className="input mt-1" disabled={busy} value={settings.frequency} onChange={e=>void save({frequency:e.target.value as GlobalBenchmarkSettings['frequency']})}><option value="weekly">Weekly (recommended)</option><option value="daily">Daily</option><option value="manual">Manual only</option></select></label>
        <label className="inline-flex gap-2 items-center text-sm"><input type="checkbox" checked={settings.world_bank_enabled} disabled={busy} onChange={e=>void save({world_bank_enabled:e.target.checked})}/>World Bank API</label>
        <label className="inline-flex gap-2 items-center text-sm"><input type="checkbox" checked={settings.bls_enabled} disabled={busy} onChange={e=>void save({bls_enabled:e.target.checked})}/>U.S. BLS API</label>
      </div>
      <p className="muted text-xs">OECD is reserved until a specific SDMX dataflow has been validated. APQC automated scraping is not supported; neither source contributes observations in this release.</p>
      <div className="flex flex-wrap gap-3 items-center"><button type="button" className="btn-primary" disabled={busy||!settings.enabled} onClick={()=>void refresh()}><RefreshCw size={16} className={busy?'animate-spin':''}/> {busy?'Working…':'Refresh now'}</button><button type="button" className="btn-secondary" disabled={busy} onClick={()=>void load()}><Activity size={16}/>Reload stored data</button></div>
      <div className="text-xs muted flex flex-wrap gap-x-5 gap-y-1"><span>Last check: {stamp(settings.last_attempt_at)}</span><span>Last successful data check: {stamp(settings.last_success_at)}</span></div>
      {settings.last_error&&<p className="text-xs text-amber-700 dark:text-amber-300" role="status">Latest source warnings: {settings.last_error}</p>}
      {runs[0]&&<details><summary className="cursor-pointer text-sm font-semibold">Recent refresh history</summary><ul className="mt-2 text-xs muted space-y-1">{runs.map(run=><li key={run.id}>{stamp(run.started_at)} · {run.status} · {run.imported_count} checked</li>)}</ul></details>}
    </div>}
    {settings&&!settings.enabled&&<div className="soft-panel p-5 flex gap-3 items-start"><ShieldAlert className="shrink-0 text-amber-600" size={19}/><p className="text-sm muted">Global intelligence is OFF. Existing Industry Insights remain active; no external data is requested until a TSG administrator enables it. Select <strong>Global settings</strong> to enable.</p></div>}
    {settings?.enabled&&<>
      <div className="flex flex-wrap items-center gap-3 justify-between"><span className="text-sm font-semibold inline-flex gap-2 items-center"><Database size={16} className="text-violet-500"/> {observations.length} verified stored observations</span><label className="field-label text-sm">External geography<select className="input mt-1" value={geography} onChange={e=>{setGeography(e.target.value);setActiveMetric('');}}><option value="USA">United States</option><option value="WLD">World aggregate (where available)</option></select></label></div>
      <InfoBanner><strong>Context, not an identical peer cohort:</strong> {industry?`“${industry}” is the selected TSG client industry, but the external indicators below are country/economy-wide aggregates, NOT a ${industry} industry average.`:'External metrics describe their stated geography, not a selected TSG industry.'} They cannot be numerically combined with or translated into your 1–5 assessment maturity scores. Even a World Bank index on a 1–5 scale measures a different construct.</InfoBanner>
      {!groups.length?<div className="soft-panel p-6 text-sm muted">No verified external observations match these domain/process/geography filters. {observations.length?'Clear the business-process filter or select another geography.':'Use Refresh now after enabling sources; the module never invents missing data.'} {processCategory&&'Only explicit, conservative thematic mappings are displayed for a selected process.'}</div>:<>
        <div className="grid sm:grid-cols-3 gap-3"><div className="soft-panel p-4"><p className="muted text-xs">Latest published measure</p><p className="text-2xl font-extrabold tabular-nums mt-2">{latest?toValue(latest).toLocaleString(undefined,{maximumFractionDigits:2}):'—'}</p><p className="muted text-xs mt-1">{latest?.measurement_unit||'—'}</p></div>
          <div className="soft-panel p-4"><p className="muted text-xs">Change in displayed indicator</p><p className={`text-2xl font-extrabold tabular-nums mt-2 ${difference===null?'muted':'text-violet-600 dark:text-violet-300'}`}>{difference===null?'—':`${difference>0?'+':''}${difference.toLocaleString(undefined,{maximumFractionDigits:2})}`}</p><p className="muted text-xs mt-1">Last two published points, same unit; not maturity points</p></div>
          <div className="soft-panel p-4"><p className="muted text-xs">Actual observation period</p><p className="text-2xl font-extrabold mt-2">{latest?.observation_period||'—'}</p><p className="muted text-xs mt-1">Last checked: {stamp(latest?.last_verified_at||null)}</p></div>
        </div>
        <div className="grid lg:grid-cols-[280px_minmax(0,1fr)] gap-4">
          <div className="space-y-2" role="group" aria-label="Select source indicator">{groups.map(group=>{const item=group.points.at(-1)!;return <button type="button" key={group.id} onClick={()=>setActiveMetric(group.id)} className={`w-full text-left rounded-xl border p-3 transition-colors ${chosen?.id===group.id?'border-violet-400 bg-violet-500/10':'border-slate-200 dark:border-slate-700 hover:border-violet-300'}`}><span className="text-xs font-semibold text-violet-600 dark:text-violet-300">{providerLabel(item.provider)} · {item.geographic_label}</span><span className="text-sm font-bold block mt-1">{item.metric_label}</span><span className="muted text-xs mt-1 block">{group.points.length} real observations</span></button>;})}</div>
          <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 p-4"><div className="flex gap-2 items-center"><TrendingUp size={18} className="text-violet-500"/><h3 className="font-bold text-sm">Observed source trend</h3></div>
            {chart.length>1?<div role="img" aria-label={`${latest?.metric_label||'External indicator'} observed historical values; exact periods and values are provided below`} className="w-full mt-4" style={{height:260}}><ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{top:5,left:2,right:12,bottom:7}}><CartesianGrid strokeDasharray="3 3" stroke="var(--chart-tooltip-border)"/><XAxis dataKey="period" tick={{fontSize:10,fill:'var(--chart-label)'}}/><YAxis domain={['auto','auto']} width={65} tick={{fontSize:10,fill:'var(--chart-label)'}}/><Tooltip formatter={value=>[`${Number(value).toLocaleString()} ${latest?.measurement_unit||''}`,'Published value']} contentStyle={{background:'var(--chart-tooltip-bg)',color:'var(--chart-tooltip-fg)',border:'1px solid var(--chart-tooltip-border)',borderRadius:10}}/><Line type="monotone" dataKey="value" name="Source value" stroke="#9061cf" strokeWidth={3} dot={{r:3}} isAnimationActive={false} connectNulls={false}/></LineChart></ResponsiveContainer></div>:<p className="muted text-sm mt-5">Only one source observation is available. A trend cannot be inferred.</p>}
            <details className="mt-3"><summary className="text-xs font-semibold cursor-pointer">Exact historical values</summary><div className="overflow-auto max-h-48"><table className="w-full text-xs text-left mt-2"><thead><tr><th className="py-2">Period</th><th>Published value</th></tr></thead><tbody>{points.map(p=><tr key={p.observation_period} className="border-t border-slate-200 dark:border-slate-700"><td className="py-2">{p.observation_period}</td><td>{toValue(p).toLocaleString(undefined,{maximumFractionDigits:4})} {p.measurement_unit}</td></tr>)}</tbody></table></div></details>
          </div>
        </div>
        {latest&&<div className="rounded-xl border border-violet-300/50 bg-violet-500/5 p-4 space-y-3"><h3 className="font-bold flex items-center gap-2"><BookOpen size={18}/>Source, mapping and interpretation</h3><div className="grid sm:grid-cols-2 gap-3 text-sm"><div><p className="muted text-xs">Primary provider</p><strong>{providerLabel(latest.provider)}</strong></div><div><p className="muted text-xs">Geography and scope</p><strong>{latest.geographic_label} · economy-wide</strong></div><div><p className="muted text-xs">Source observation period</p><strong>{latest.observation_period}</strong></div><div><p className="muted text-xs">Source publication timestamp</p><strong>{latest.source_published_at?stamp(latest.source_published_at):'Not provided by source API'}</strong></div><div><p className="muted text-xs">Last verified against source</p><strong>{stamp(latest.last_verified_at)}</strong></div><div><p className="muted text-xs">Value last changed in TSG storage</p><strong>{stamp(latest.last_changed_at)}</strong></div></div>
          <p className="text-sm leading-relaxed"><Info size={16} className="inline mr-2 text-violet-500"/><strong>Mapping rationale:</strong> {latest.mapping_note} {processCategory?'The selected TSG process matched a reviewed thematic keyword. This does not establish direct operational comparability.':''}</p>
          {trustedLink(latest.source_url)&&<a className="text-sm text-violet-700 dark:text-violet-300 underline underline-offset-2 inline-flex items-center gap-1" href={trustedLink(latest.source_url)!} target="_blank" rel="noopener noreferrer">Original data provider & indicator <ExternalLink size={14}/></a>}
        </div>}
      </>}
      <p className="muted text-xs leading-relaxed"><CalendarClock size={14} className="inline mr-1"/>Last checked is not the source publication date. Scheduled refresh checks do not imply that providers publish new values daily or weekly. Missing or stale observations are never filled with estimates. No APQC licensed metrics are collected or displayed.</p>
    </>}
  </section>;
}
