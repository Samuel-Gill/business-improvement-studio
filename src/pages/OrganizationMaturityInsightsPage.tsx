import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {Bar,BarChart,CartesianGrid,Line,LineChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {ArrowUpRight,Filter,RefreshCw,TrendingUp} from 'lucide-react';
import {InfoBanner,PageHeading} from '../components/ui/Elements';
import {readOrganizationGroupedMaturityAssessments} from '../services/industryOrganizationGrouping';
import {buildMaturityInsights,maturityFilterOptions,questionnaireSignature,UNCLASSIFIED} from '../services/maturityAnalytics';
import {scoreBand} from '../services/scoringService';
import {studioError} from '../services/consultationService';
import {DEFAULT_MATURITY_FILTERS,type MaturityAssessment,type MaturityFilters,type MaturityGroup} from '../types/maturity';
import {useStudioStore} from '../store/useStudioStore';
import {readQuestionClassificationOptions} from '../services/cloudService';
import type {QuestionClassificationOption} from '../types/assessment';

const scoreText=(score:number|null)=>score===null?'Unavailable':`${score.toFixed(2)} / 5`;
const tooltipStyle={background:'var(--chart-tooltip-bg)',color:'var(--chart-tooltip-fg)',border:'1px solid var(--chart-tooltip-border)',borderRadius:12};
function MetricTable({groups}:{groups:MaturityGroup[]}){
  return <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{['Area','Maturity','Organizations','Scored / available'].map(heading=><th className="py-3 pr-3" key={heading}>{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-200 dark:divide-slate-700">{groups.map(group=><tr key={group.id}><th scope="row" className="py-3 pr-3 font-medium">{group.label}</th><td className="pr-3">{scoreText(group.score)}</td><td className="pr-3">{group.organizations}</td><td>{group.scored}/{group.available} ({group.coverage}%)</td></tr>)}</tbody></table></div>;
}
function MaturityBars({title,description,groups,color='#268b98',children}:{title:string;description:string;groups:MaturityGroup[];color?:string;children?:ReactNode}){
  const scored=groups.filter(group=>group.score!==null),shown=scored.slice(0,12);
  return <section className="panel p-5 sm:p-6 min-w-0"><h2 className="font-bold text-lg">{title}</h2><p className="muted text-xs mt-2 mb-4 leading-relaxed">{description}</p>
    {!scored.length?<div className="soft-panel p-6 text-sm muted">No scored responses match this view. Missing and unscored areas have no maturity score.</div>:<>
      <div role="img" aria-label={`${title}. Scores range from 1 to 5. Exact values and sample sizes are available in the table below.`} className="w-full" style={{height:Math.max(160,shown.length*42+36)}}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={shown} layout="vertical" margin={{top:0,right:12,bottom:5,left:0}} accessibilityLayer>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--chart-tooltip-border)"/><XAxis type="number" domain={[0,5]} ticks={[1,2,3,4,5]} tick={{fill:'var(--chart-label)',fontSize:11}}/>
          <YAxis type="category" dataKey="label" width={145} tick={{fill:'var(--chart-label)',fontSize:11}} tickFormatter={value=>String(value).length>23?`${String(value).slice(0,21)}…`:String(value)}/>
          <Tooltip contentStyle={tooltipStyle} formatter={value=>[`${Number(value).toFixed(2)} / 5`,'Maturity']}/><Bar dataKey="score" fill={color} radius={[0,5,5,0]} maxBarSize={24} isAnimationActive={false}/>
        </BarChart></ResponsiveContainer>
      </div>
      {scored.length>shown.length&&<p className="muted text-xs mb-3">Showing {shown.length} of {scored.length} scored areas. The table includes all areas.</p>}
    </>}
    {children}
    {!!groups.length&&<details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-brand-700 dark:text-sky-300">View scores, coverage and sample sizes</summary><MetricTable groups={groups}/></details>}
  </section>;
}
export function OrganizationMaturityInsightsPage(){
  const domains=useStudioStore(state=>state.domains),bank=useStudioStore(state=>state.bank),processes=useStudioStore(state=>state.processes);
  const [classificationOptions,setClassificationOptions]=useState<QuestionClassificationOption[]>([]);
  const [source,setSource]=useState<MaturityAssessment[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[filters,setFilters]=useState<MaturityFilters>({...DEFAULT_MATURITY_FILTERS}),[sort,setSort]=useState('lowest');
  const load=async()=>{setLoading(true);setError('');try{const [assessments,taxonomy]=await Promise.all([readOrganizationGroupedMaturityAssessments(),readQuestionClassificationOptions()]);setSource(assessments);setClassificationOptions(taxonomy);}catch(e){setSource([]);setError(studioError(e,'Unable to load secure maturity insights.'));}finally{setLoading(false);}};
  useEffect(()=>{void load();},[]);
  const results=useMemo(()=>buildMaturityInsights(source,filters),[source,filters]);
  const options=useMemo(()=>{
    const historical=maturityFilterOptions(source,filters.domain);
    const merge=(existing:{id:string;label:string}[],current:{id:string;label:string}[])=>{const values=new Map(current.map(option=>[option.id,option.label]));for(const option of existing)values.set(option.id,option.label);return [...values].map(([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label));};
    const currentQuestions=bank.filter(question=>!filters.domain||question.domain===filters.domain);
    return {...historical,
      domainElement:merge(historical.domainElement,classificationOptions.filter(option=>option.kind==='domain_element')),
      changeElement:merge(historical.changeElement,classificationOptions.filter(option=>option.kind==='change_element')),
      processCategory:merge(historical.processCategory,processes.filter(process=>!process.parent_id&&(!filters.domain||currentQuestions.some(question=>question.processCategoryId===process.id))).map(process=>({id:process.id,label:process.name}))),
      dataObject:merge(historical.dataObject,currentQuestions.filter(q=>q.dataObjectId&&q.dataObjectName&&(!filters.processCategory||q.processCategoryId===filters.processCategory)).map(q=>({id:q.dataObjectId!,label:q.dataObjectName!}))),
      subprocess:merge(historical.subprocess,processes.filter(process=>process.parent_id&&(!filters.processCategory||process.parent_id===filters.processCategory)&&(!filters.domain||currentQuestions.some(question=>question.subprocessId===process.id))).map(process=>({id:process.id,label:process.name})))
    };
  },[source,filters.domain,filters.processCategory,bank,processes,classificationOptions]);
  const domainOptions=useMemo(()=>{
    const values=new Map(domains.filter(domain=>domain.active).map(domain=>[domain.id,domain.label]));
    for(const option of options.domain)values.set(option.id,option.label+(domains.find(domain=>domain.id===option.id)?.active===false?' (archived)':''));
    return [...values].map(([id,label])=>({id,label}));
  },[domains,options.domain]);
  const organizations=useMemo(()=>{
    const values=new Map<string,string>();
    for(const entry of [...source].sort((a,b)=>(a.record.submittedAt||'').localeCompare(b.record.submittedAt||'')))values.set(entry.ownerId,entry.record.company.organizationName||'Unnamed organization');
    return [...values].map(([id,label])=>({id,label})).sort((a,b)=>a.label.localeCompare(b.label));
  },[source]);
  const comparison=useMemo(()=>[...results.organizations].sort((a,b)=>sort==='name'?a.label.localeCompare(b.label):a.score===null?1:b.score===null?-1:sort==='highest'?b.score-a.score:a.score-b.score),[results.organizations,sort]);
  const change=(key:keyof MaturityFilters,value:string)=>setFilters(previous=>({...previous,[key]:value,...(key==='domain'?{processCategory:'',subprocess:'',dataObject:''}:{}),...(key==='domainElement'?{dataObject:''}:{}),...(key==='processCategory'?{subprocess:'',dataObject:''}:{})}));
  const select=(key:keyof MaturityFilters,label:string,values:{id:string;label:string}[],all='All')=><label className="field-label text-xs" key={key}>{label}<select className="input text-sm mt-2" value={filters[key]} onChange={event=>change(key,event.target.value)}><option value="">{all}</option>{values.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>;
  const selectedOrg=filters.organization?results.organizations.find(org=>org.id===filters.organization):undefined;
  const trend=filters.organization?results.individualTrend:results.trend;
  const scoredTrend=trend.filter(point=>point.score!==null);
  const historyQuestionnaires=new Set(results.history.filter(entry=>!filters.organization||entry.ownerId===filters.organization).map(entry=>questionnaireSignature(entry.record))).size;
  return <div className="space-y-6">
    <PageHeading eyebrow="ADMIN / CONSULTING ANALYTICS" title="Organization Maturity Insights" description="Compare assessed capabilities across company teams and standalone clients, find recurring gaps and explore maturity over time."
      action={<button className="btn-secondary" disabled={loading} onClick={()=>void load()}><RefreshCw size={16} className={loading?'animate-spin':''}/>{loading?'Loading…':'Refresh insights'}</button>}/>
    {error&&<div role="alert"><InfoBanner tone="warning">{error}</InfoBanner></div>}
    <section className="panel p-5 space-y-4" aria-label="Maturity insight filters"><div className="flex flex-wrap justify-between gap-3"><h2 className="font-bold inline-flex gap-2 items-center"><Filter size={18}/>Focus your analysis</h2><button className="text-sm font-semibold text-brand-700 dark:text-sky-300" onClick={()=>setFilters({...DEFAULT_MATURITY_FILTERS})}>Reset filters</button></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-2">
        {select('domain','Assessment Domain',domainOptions,'All assessed domains')}
        {select('domainElement','Domain Element',options.domainElement,'All domain elements')}
        {select('processCategory',filters.domainElement==='master-data'?'Master Data Area':filters.domainElement==='reporting'?'Reporting Area':'Business Process',options.processCategory,'All categories')}
        {select('dataObject','Data Object',options.dataObject,'All Data Objects')}
        {select('changeElement','Transformation / Change Management',options.changeElement,'All POPIT / custom elements')}
        {select('subprocess','Subprocess',options.subprocess,'All subprocesses')}
        {select('organization','Organization',organizations,'All organizations')}
      </div>
      <details><summary className="cursor-pointer text-sm font-semibold">Industry, dates and account filters</summary><div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
        {select('industry','Industry',[...new Set(source.map(entry=>entry.record.company.industry).filter(Boolean))].sort().map(value=>({id:value,label:value})),'All industries')}
        {select('accountStatus','Submitting account status',[{id:'active',label:'Active'},{id:'inactive',label:'Inactive'}],'All account statuses')}
        {select('releaseStatus','Findings release',[{id:'pending',label:'Pending review'},{id:'ready',label:'Released'}],'All release statuses')}
        <label className="field-label text-xs">Submitted from<input className="input mt-2" type="date" value={filters.from} onChange={e=>change('from',e.target.value)}/></label><label className="field-label text-xs">Submitted through<input className="input mt-2" type="date" value={filters.to} onChange={e=>change('to',e.target.value)}/></label>
      </div></details>
      <div className="border-t border-slate-200 dark:border-slate-700 pt-4"><label className="field-label text-xs max-w-xl">Comparison sample<select className="input text-sm mt-2" value={filters.mode} onChange={e=>change('mode',e.target.value)}><option value="latest">Latest matching submission per organization</option><option value="all">All historical submissions · equal organization weight</option></select></label><p className="muted text-xs leading-relaxed">Organization means use the existing question and domain weights. Historical mode averages assessments within each organization before giving organizations equal weight. Latest is chosen after date/account/release filters and before question filters. Linked company accounts share one organization identity; standalone clients retain separate identities. Team section drafts are not counted as company submissions.</p></div>
      {filters.from&&filters.to&&filters.from>filters.to&&<p role="alert" className="text-sm text-rose-700 dark:text-rose-300">The start date must be on or before the end date.</p>}
    </section>
    {loading?<div className="panel p-8 muted" role="status">Loading submitted assessment snapshots…</div>:error?<div className="panel p-8 muted">Insights are unavailable until the secure request succeeds. Use Refresh insights to retry.</div>:<>
      {!source.length&&!error&&<InfoBanner>No submitted client assessments are available yet. Real submitted assessments will populate these insights.</InfoBanner>}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">{[
        {label:'Organizations assessed',value:results.metric.organizations,sub:`${results.organizations.filter(org=>org.score!==null).length} with scored data`},
        {label:'Submissions analyzed',value:results.metric.assessments,sub:filters.mode==='latest'?'Latest matching submission per organization':'All matching submitted assessments'},
        {label:'Average maturity',value:scoreText(results.metric.score),sub:results.metric.score===null?'Insufficient scored data':scoreBand(results.metric.score).label},
        {label:'Scored question coverage',value:`${results.metric.coverage}%`,sub:`${results.metric.scored} scored / ${results.metric.available} available`},
        {label:'Lowest-scoring domain',value:results.weakest?.label||'Unavailable',sub:scoreText(results.weakest?.score??null)},
        {label:'Highest-scoring domain',value:results.strongest?.label||'Unavailable',sub:scoreText(results.strongest?.score??null)},
        {label:'Organizations requiring attention',value:results.attention,sub:'Available maturity below 3.40 / 5'},
        {label:'Questionnaire scopes',value:results.questionnaireCount,sub:'Distinct filtered snapshot definitions'}
      ].map(kpi=><div className="panel p-4 sm:p-5 min-w-0" key={kpi.label}><p className="muted text-xs font-semibold">{kpi.label}</p><p className="text-xl font-extrabold mt-3 break-words">{kpi.value}</p><p className="muted text-xs mt-2">{kpi.sub}</p></div>)}</div>
      <InfoBanner tone="info">Each linked company is counted once, regardless of its number of team logins. Standalone accounts remain separate; only submitted assessment snapshots are included. The account-status filter applies to the submitting login, not the organization itself.</InfoBanner>
      <InfoBanner tone={results.questionnaireCount>1?'warning':'info'}>{results.questionnaireCount>1?'These organizations have different questionnaire definitions or assessed scopes. Scores describe their selected questions and are not equivalent benchmark results.':'Scores describe only the selected, assessed questions. Unassessed areas have no score.'} Coverage counts scored questions separately from maturity performance. N/A, unknown and informational answers are excluded from score averages. Older missing classifications appear as Unclassified.</InfoBanner>
      <section className="panel p-5 sm:p-6 space-y-4"><div className="flex flex-wrap justify-between gap-4 items-center"><div><h2 className="font-bold text-lg">Organization maturity comparison</h2><p className="muted text-xs mt-2">Select an organization below to explore its assessments and capability breakdowns.</p></div><label className="text-xs font-semibold">Sort organizations<select className="input mt-2 text-sm" value={sort} onChange={e=>setSort(e.target.value)}><option value="lowest">Lowest maturity</option><option value="highest">Highest maturity</option><option value="name">Organization name</option></select></label></div>
        <MaturityBars title="Maturity across organizations" description="Filtered assessment scores on the existing 1–5 scale; unscored organizations appear in the table." groups={comparison} color="#237bb1"/>
        <div className="overflow-x-auto"><table className="w-full text-sm text-left"><caption className="sr-only">Organization comparison with sample size and assessment scope</caption><thead><tr>{['Organization','Maturity','Coverage','Sample / scope'].map(label=><th className="py-3 pr-3" key={label}>{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-200 dark:divide-slate-700">{comparison.map(org=><tr key={org.id}><th scope="row" className="py-4 pr-3 min-w-40"><button className="text-brand-700 dark:text-sky-300 font-bold text-left hover:underline" onClick={()=>change('organization',org.id)}>{org.label}<ArrowUpRight size={13} className="inline ml-1"/></button><p className="muted text-xs font-normal mt-1">{org.industry} · {org.id.startsWith('organization:')?'Company team':'Standalone client'} · Latest submitting account: {org.active?'active':'inactive'}</p></th><td className="pr-3 min-w-36"><strong>{scoreText(org.score)}</strong><p className="muted text-xs mt-1">{org.score===null?'No scored data':scoreBand(org.score).label}</p></td><td className="pr-3 min-w-32">{org.scored}/{org.available}<p className="muted text-xs mt-1">{org.coverage}% scored</p></td><td className="text-xs muted min-w-48">{org.assessments} submission(s)<p className="mt-1">{org.scopeLabels.join(', ')}</p><p className="mt-1">{org.questionnaireCount} questionnaire scope(s)</p></td></tr>)}</tbody></table>{!comparison.length&&<p className="muted text-sm p-5">No organizations have assessed questions matching these filters.</p>}</div>
      </section>
      {filters.organization&&<section className="panel p-5 sm:p-6 space-y-4 border-teal-300 dark:border-teal-800"><h2 className="font-bold text-lg">{organizations.find(org=>org.id===filters.organization)?.label||'Organization'} · Assessment detail</h2><p className="muted text-sm">{selectedOrg?.industry||'No matching comparison data'} · {results.history.length} matching completed assessment(s). The domain, process and transformation charts below now describe this organization.</p>
        <div className="grid sm:grid-cols-2 gap-3">{results.history.map(entry=><Link key={entry.id} className="soft-panel p-4 flex justify-between gap-3" to={`/results/${entry.id}`}><div><p className="font-semibold text-sm">{entry.record.type==='quick'?'Historical Quick Assessment':'Business Assessment'}</p><p className="muted text-xs mt-1">{(entry.record.submittedAt||entry.record.createdAt).slice(0,10)} · {entry.record.reviewStatus==='ready'?'Released':'Pending review'}</p><p className="muted text-xs mt-1 break-all">Assessment {entry.id}</p></div><ArrowUpRight size={17} className="shrink-0"/></Link>)}</div>
        {!!results.domains.filter(domain=>domain.score!==null&&domain.score<3.4).length&&<p className="text-sm">Areas requiring attention: {results.domains.filter(domain=>domain.score!==null&&domain.score<3.4).map(domain=>`${domain.label} (${domain.score?.toFixed(2)})`).join(', ')}.</p>}
      </section>}
      <div className="grid xl:grid-cols-2 gap-4"><MaturityBars title="Maturity by Assessment Domain" description="Domains without scored responses are omitted from the chart. Samples can differ by domain." groups={results.domains}/><MaturityBars title="Transformation / Change (POPIT)" description="People, Organization, Process, Information, Technology and custom elements from historical question snapshots." groups={results.changes}/></div>
      <div className="grid xl:grid-cols-2 gap-4"><MaturityBars title="Maturity by Business Process / Master Data Area" description="Shows the underlying category for each stored Domain Element. Choose a Domain Element to compare like with like." groups={[...results.processes].sort((a,b)=>(a.score??6)-(b.score??6))}/><MaturityBars title="Maturity by Domain Element" description="Master Data, Business Process, Reporting and other stored classifications remain separate from Assessment Domain." groups={results.domainElements}/></div>
      <section className="panel p-5 sm:p-6 space-y-4"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-bold text-lg inline-flex gap-2 items-center"><TrendingUp size={20}/>{filters.organization?'Organization maturity across submissions':'Submitted-assessment maturity over time'}</h2><p className="muted text-xs mt-2">{filters.organization?'Each point is a separate submission from this organization. Scope changes can affect apparent movement.':'Each period averages matching submissions within each organization, then weights organizations equally. The cohort can change; this is not within-organization improvement.'} This trend uses all submissions matching the filters, independently of the latest/all comparison sample.</p></div>{!filters.organization&&<label className="text-xs font-semibold">Group by<select className="input mt-2" value={filters.period} onChange={e=>change('period',e.target.value)}><option value="month">Month</option><option value="quarter">Quarter</option></select></label>}</div>
        {scoredTrend.length<2?<div className="soft-panel p-6 muted text-sm">At least two scored {filters.organization?'submissions':'periods'} are needed to display a trend. A single result does not establish improvement.</div>:<><div className="h-64 w-full" role="img" aria-label="Maturity time series on a 1–5 scale"><ResponsiveContainer width="100%" height="100%"><LineChart data={trend} margin={{top:10,right:15,left:-20,bottom:5}} accessibilityLayer><CartesianGrid strokeDasharray="3 3" stroke="var(--chart-tooltip-border)"/><XAxis dataKey="period" tick={{fill:'var(--chart-label)',fontSize:11}}/><YAxis domain={[1,5]} ticks={[1,2,3,4,5]} tick={{fill:'var(--chart-label)',fontSize:11}}/><Tooltip contentStyle={tooltipStyle} formatter={value=>[`${Number(value).toFixed(2)} / 5`,'Maturity']}/><Line dataKey="score" stroke="#238a9b" strokeWidth={3} dot={{r:4}} connectNulls={false} isAnimationActive={false}/></LineChart></ResponsiveContainer></div>
          <details><summary className="cursor-pointer text-xs font-semibold text-brand-700 dark:text-sky-300">View trend sample sizes</summary><MetricTable groups={trend.map((point,index)=>({...point,id:String(index),label:point.period}))}/></details></>}
        {filters.organization&&historyQuestionnaires>1&&<p className="text-xs muted">These submissions include {historyQuestionnaires} distinct frozen questionnaire scopes. Compare their original questionnaire scopes before interpreting change.</p>}
      </section>
      {options.dataObject.some(option=>option.id!==UNCLASSIFIED)&&<MaturityBars title="Maturity by Data Object" description="Finance Master Data objects recorded in submitted question snapshots." groups={results.dataObjects}/>}
      {options.subprocess.some(option=>option.id!==UNCLASSIFIED)&&<MaturityBars title="Subprocess maturity" description="Only classifications recorded in the original snapshots are used." groups={results.subprocesses}/>}
    </>}
  </div>;
}
