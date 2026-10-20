import {useAuth} from '../auth/AuthProvider';
import {mayViewFindings} from '../services/reviewAccess';
import {useState} from 'react';
import {useLocation,useNavigate,useParams} from 'react-router-dom';
import {ArrowRight,Download,Send,ShieldAlert,TrendingUp,AlertCircle,FileText,CheckCircle2,RotateCcw,Building2} from 'lucide-react';
import {DOMAIN_LABELS} from '../types/assessment';
import {appConfig,isPresentationMode,shouldSendReportEmail} from '../config/appConfig';
import {useStudioStore} from '../store/useStudioStore';
import {upgradeAssessment} from '../services/assessmentService';
import {analyzeAssessment} from '../services/scoringService';
import {getRecommendations,summarizeOpportunity} from '../services/recommendationService';
import {downloadReport} from '../services/pdfService';
import {emailAssessmentToAdmin} from '../services/emailService';
import {DomainRadar,DomainBars,RiskPie,PriorityMatrix} from '../components/charts/AssessmentCharts';
import {PageHeading,InfoBanner,PriorityBadge} from '../components/ui/Elements';
import {TurnstileWidget} from '../components/assessment/TurnstileWidget';
import {backendEnabled} from '../services/supabaseClient';
import {readAssignedDomains,readCloudBank,readAssessmentDomains} from '../services/cloudService';
const timeframes=['0–30 days','31–60 days','61–90 days','Longer term'] as const;
export function ResultsPage(){const {user}=useAuth();const {id}=useParams(),navigate=useNavigate(),location=useLocation(),records=useStudioStore(s=>s.records),upsert=useStudioStore(s=>s.updateRecord),bank=useStudioStore(s=>s.bank),assignedDomains=useStudioStore(s=>s.assignedDomains),domains=useStudioStore(s=>s.domains),activeUserId=useStudioStore(s=>s.activeUserId);
  const record=records.find(r=>r.id===id),[downloading,setDownloading]=useState(false),[retrying,setRetrying]=useState(false),[token,setToken]=useState(''),[alert,setAlert]=useState('');
  if(!record)return <div className="panel p-8">Assessment not found or not available to your account.</div>;
  if(record.stage==='draft')return <div className="panel p-8"><h1 className="section-title mb-4">Finish your assessment first</h1><button className="btn-primary" onClick={()=>navigate(`/assess/questions/${record.id}`)}>Continue questions<ArrowRight size={17}/></button></div>;
  if(!mayViewFindings(record,backendEnabled,user?.role==='admin'))return <div className="panel p-8"><h1 className="text-xl font-bold">Findings pending consultant review</h1><p className="muted mt-3">Your assessment is safely submitted. Findings, analysis and report downloads become available once TSG marks the report ready for review.</p><button className="btn-primary mt-5" onClick={()=>navigate('/my-assessments')}>Back to my assessments</button></div>;
  const data=analyzeAssessment(record),recommendations=getRecommendations(record);
  const validDomains=data.domains.filter(d=>d.score!==null).sort((a,b)=>(b.score||0)-(a.score||0));
  const notice=(location.state as {submissionMessage?:string}|null)?.submissionMessage;
  const download=async()=>{setDownloading(true);try{await downloadReport(record,'client');}catch{setAlert('Unable to generate the report in this browser. Please try again.');}finally{setDownloading(false);}};
  const upgrade=async()=>{try{
    const latestDomains=backendEnabled?await readAssessmentDomains():domains;
    const latest=backendEnabled?await readAssignedDomains(activeUserId||'',latestDomains.filter(d=>d.active).map(d=>d.id)):assignedDomains;
    const currentBank=backendEnabled?await readCloudBank():bank;
    const next=upgradeAssessment(record,backendEnabled?currentBank:undefined,backendEnabled?latest:undefined,Object.fromEntries(latestDomains.map(d=>[d.id,d.label])));
    await upsert(next);navigate(`/assess/questions/${next.id}`);
  }catch(e){setAlert(e instanceof Error?e.message:'Unable to start the detailed assessment.');}};
  const retry=async()=>{if(retrying)return;if(!backendEnabled&&!token){setAlert('Complete security verification before retrying email delivery.');return;}
    setRetrying(true);setAlert('');await upsert({...record,emailStatus:'sending'});
    try{const deliveryId=await emailAssessmentToAdmin(record,backendEnabled?'':token);
      await upsert({...record,emailStatus:'sent',deliveryId,emailError:undefined});setAlert('Provider accepted the administrator PDF email.');}
    catch(e){const text=e instanceof Error?e.message:'Delivery failed';await upsert({...record,emailStatus:'failed',emailError:text});setAlert(text);}
    finally{setRetrying(false);setToken('');}
  };
  return <div className="space-y-6 max-w-[1270px]">
    <PageHeading eyebrow="ASSESSMENT RESULTS / CLIENT SUMMARY" title={record.company.organizationName} description={`${record.type==='quick'?'Quick / preliminary':'Detailed'} business readiness assessment · ${new Date(record.submittedAt||record.createdAt).toLocaleDateString()}`}
      action={appConfig.reports.allowClientDownload&&<button onClick={()=>void download()} disabled={downloading} className="btn-primary"><Download size={17}/>{downloading?'Preparing PDF…':'Download your assessment report'}</button>}/>
    <InfoBanner>Assessment scope: {data.domains.map(d=>record.domainNames?.[d.domain]||DOMAIN_LABELS[d.domain]||d.domain).join(', ')}. Unselected business areas were not assessed and are not included in your score.</InfoBanner>
    {record.isDemo&&<InfoBanner tone="warning"><strong>DEMO DATA:</strong> Riverbend Supply Co. is fictional. All scores, charts and actions below are generated from sample answers.</InfoBanner>}
    {record.type==='quick'&&<InfoBanner tone="warning"><strong>Preliminary findings.</strong> A short screening assessment does not provide the same depth or confidence as a detailed review. Seek consultant validation before decisions.</InfoBanner>}
    {(notice||alert)&&<InfoBanner tone={alert?'warning':isPresentationMode&&!shouldSendReportEmail||record.emailStatus==='sent'?'success':'warning'}>{alert||notice}</InfoBanner>}
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="panel p-6 sm:col-span-2 xl:col-span-1"><div className="text-sm font-semibold muted">Overall business maturity</div>
        <div className="mt-5 flex items-center gap-5"><div className="w-[112px] h-[112px] shrink-0 rounded-full flex items-center justify-center" style={{background:`conic-gradient(#2985db ${(data.overall||0)/5*100}%,#d8e6f3 0)`}}>
          <div className="rounded-full w-[88px] h-[88px] flex flex-col justify-center items-center bg-white dark:bg-[#13273a]"><strong className="text-[30px] text-navy-900 dark:text-white">{data.overall?.toFixed(1)||'--'}</strong><span className="text-xs muted">out of 5</span></div></div>
          <div><div className="text-2xl font-extrabold text-brand-700 dark:text-[#78caf2]">{data.percent===null?'—':`${data.percent}%`}</div><div className="text-xs muted mt-1">Score / 5 × 100</div></div></div>
        <div className="mt-5 text-sm font-semibold" style={{color:data.classification.color}}>{data.overall===null?'Insufficient data':data.classification.label}</div></div>
      {[
        {label:'Questions answered',value:`${data.answered}/${data.total}`,icon:CheckCircle2,sub:`${data.completion}% completion`},
        {label:'Improvement opportunities',value:String(recommendations.length),icon:TrendingUp,sub:'Linked to your responses'},
        {label:'Evidence confidence',value:data.evidenceConfidence,icon:ShieldAlert,sub:'Self-reported; not verified'}
      ].map(({label,value,icon:Icon,sub})=><div key={label} className="panel p-6"><div className="flex justify-between gap-3"><p className="text-sm font-semibold muted">{label}</p><Icon className="text-brand-600 dark:text-sky-300" size={20}/></div><div className="font-extrabold text-2xl sm:text-3xl mt-7 text-navy-900 dark:text-white">{value}</div><div className="text-xs muted mt-2">{sub}</div></div>)}
    </div>
    <div className="grid lg:grid-cols-2 gap-4"><DomainRadar data={data} domainNames={record.domainNames}/><DomainBars data={data}/></div>
    <div className="grid xl:grid-cols-2 gap-4"><RiskPie data={data}/><PriorityMatrix recommendations={recommendations}/></div>
    <div className="grid lg:grid-cols-2 gap-4"><div className="panel p-6"><h2 className="font-bold text-lg flex gap-2 items-center"><TrendingUp size={21} className="text-teal-600 dark:text-teal-300"/>Strongest assessed areas</h2>
      <p className="muted text-sm my-3">Three domains with the strongest response-derived scores; strength does not imply compliance certification.</p><div className="space-y-3">{validDomains.slice(0,3).map(d=><div key={d.domain} className="soft-panel p-4 flex justify-between items-center gap-3"><span className="font-semibold text-sm">{record.domainNames?.[d.domain]||DOMAIN_LABELS[d.domain]||d.domain}</span><span className="font-extrabold text-teal-700 dark:text-teal-300">{d.score?.toFixed(2)}/5</span></div>)}{!validDomains.length&&<p className="muted">No domains scored.</p>}</div></div>
      <div className="panel p-6"><h2 className="font-bold text-lg flex gap-2 items-center"><AlertCircle size={21} className="text-amber-600"/>Priority areas to develop</h2>
        <p className="muted text-sm my-3">These domains warrant earlier review based on the responses provided.</p><div className="space-y-3">{[...validDomains].reverse().slice(0,3).map(d=><div key={d.domain} className="soft-panel p-4 flex justify-between items-center gap-3"><span className="font-semibold text-sm">{record.domainNames?.[d.domain]||DOMAIN_LABELS[d.domain]||d.domain}</span><span className="font-extrabold text-brand-700 dark:text-sky-300">{d.score?.toFixed(2)}/5</span></div>)}</div></div>
    </div>
    <section className="panel p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4 mb-5"><div><h2 className="text-xl font-bold text-navy-900 dark:text-white">Recommended actions</h2><p className="muted text-sm mt-2">{summarizeOpportunity(record)}</p></div><button type="button" className="btn-secondary" onClick={()=>navigate(`/blueprint/${record.id}`)}>Full blueprint<ArrowRight size={17}/></button></div>
      {!recommendations.length?<InfoBanner>There are no response-linked gaps below the scoring threshold. Results may still be incomplete or need verification.</InfoBanner>:<div className="grid md:grid-cols-2 gap-4">{recommendations.slice(0,6).map((r,i)=><div className="soft-panel p-5" key={r.id}>
        <div className="flex flex-wrap items-center gap-2 mb-3"><span className="tiny-badge">{String(i+1).padStart(2,'0')} · {record.domainNames?.[r.domain]||DOMAIN_LABELS[r.domain]||r.domain}</span><PriorityBadge priority={r.priority}/></div>
        <h3 className="font-bold text-navy-900 dark:text-white leading-relaxed">{r.action}</h3><p className="muted text-sm mt-3">{r.expectedOutcome}</p><div className="mt-4 text-xs font-semibold text-brand-700 dark:text-sky-300">{r.timeframe} · {r.suggestedOwner}</div></div>)}</div>}
    </section>
    <section className="panel p-6 sm:p-8"><h2 className="text-xl font-bold text-navy-900 dark:text-white">Your 90-day improvement roadmap</h2><p className="muted text-sm mt-2">Suggested timeframes for planning and consultant validation.</p>
      <div className="grid md:grid-cols-4 gap-3 mt-6">{timeframes.map((t,i)=>{const items=recommendations.filter(r=>r.timeframe===t);return <div key={t} className="soft-panel p-4"><div className="tiny-badge">PHASE {i+1}</div><h3 className="font-bold mt-3 text-sm">{t}</h3><p className="muted text-xs mt-2">{items.length} proposed actions</p><ul className="list-disc pl-4 mt-4 space-y-2 text-xs leading-relaxed">{items.slice(0,3).map(r=><li key={r.id}>{r.action}</li>)}</ul></div>})}</div>
    </section>
    <div className="panel p-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between"><div><h2 className="font-bold text-lg">Next steps</h2><p className="muted text-sm mt-1">Review the findings, validate key assumptions and agree action owners.</p></div>
      <div className="flex flex-wrap gap-3">{record.type==='quick'&&appConfig.assessment.enableDetailedAssessment&&<button className="btn-primary" onClick={()=>void upgrade()}>Upgrade to detailed<ArrowRight size={17}/></button>}
        <button className="btn-secondary" onClick={()=>navigate(`/findings/${record.id}`)}>Explore findings</button></div></div>
    {user?.role==='admin'&&(backendEnabled||!isPresentationMode||shouldSendReportEmail)&&<div className="panel p-6"><h2 className="font-bold text-lg flex items-center gap-2"><Send size={18}/>Administrator delivery status</h2>
      <p className="muted mt-2 text-sm">{record.emailStatus==='sent'?'The provider accepted the full administrator PDF for delivery. Inbox receipt is not guaranteed.':record.emailStatus==='failed'?`Not sent: ${record.emailError||'The last attempt was unsuccessful.'}`:record.emailStatus==='sending'?'Delivery started but not confirmed. You can attempt again if needed.':'No confirmed email submission.'}</p>
      {record.emailStatus==='sent'&&record.deliveryId&&<p className="muted text-xs mt-2">Provider reference: {record.deliveryId}</p>}
      {!record.isDemo&&record.emailStatus!=='sent'&&(backendEnabled||shouldSendReportEmail)&&<div className="mt-5 max-w-xl space-y-3">{!backendEnabled&&<TurnstileWidget onToken={setToken}/>}<button className="btn-secondary" disabled={retrying||(!backendEnabled&&!token)} onClick={()=>void retry()}><RotateCcw size={17}/>{retrying?'Sending…':'Retry sending report to administrator'}</button></div>}
    </div>}
    <div className="text-xs muted leading-relaxed pb-3"><Building2 className="inline mr-1" size={14}/>{appConfig.privacy.limitationsNotice}</div>
  </div>;
}
