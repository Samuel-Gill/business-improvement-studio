import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowRight,Building2,ChartNoAxesColumnIncreasing,ClipboardCheck,Eye,FileDown,Search,TrendingUp} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {getDraftSummary} from '../services/draftService';
import {analyzeAssessment} from '../services/scoringService';
import {downloadReport} from '../services/pdfService';
import {appConfig} from '../config/appConfig';
import {backendEnabled} from '../services/supabaseClient';
import {useAuth} from '../auth/AuthProvider';
import {dispatchCloudNotifications,getStoredReport,listCloudNotifications,setCloudReviewStatus} from '../services/cloudService';
import type {CloudNotificationStatus} from '../services/cloudService';
import {mayViewFindings} from '../services/reviewAccess';
import {publishConsultantReport} from '../services/reportPublishing';
import {PageHeading,InfoBanner} from '../components/ui/Elements';

/** Browser-local consultant overview; does not provide authentication or shared storage. */
export function ConsultantOverviewPage(){
  const navigate=useNavigate();
  const {user}=useAuth();
  const admin=user?.role==='admin';
  const allRecords=useStudioStore(s=>s.records),seedDemo=useStudioStore(s=>s.seedDemo);
  const records=admin?allRecords:allRecords.filter(r=>r.stage!=='draft'||getDraftSummary(r).answered>0);
  const [search,setSearch]=useState(''),[kind,setKind]=useState('all'),[error,setError]=useState(''),[working,setWorking]=useState<string|null>(null);
  const [refreshing,setRefreshing]=useState(false);
  const [notifications,setNotifications]=useState<CloudNotificationStatus[]>([]);
  const reloadNotifications=async()=>{
    if(backendEnabled&&admin)setNotifications(await listCloudNotifications());
  };
  useEffect(()=>{if(backendEnabled&&admin)void listCloudNotifications().then(setNotifications).catch(()=>{});},[admin]);
  const notificationStatus=(id:string,kind:CloudNotificationStatus['kind'])=>notifications.find(n=>n.assessment_id===id&&n.kind===kind)?.status;

  const refreshAssessments=useStudioStore(s=>s.refreshAssessments);
  const completed=records.filter(r=>r.stage==='submitted');
  const scored=completed.filter(r=>mayViewFindings(r,backendEnabled,admin)).map(analyzeAssessment).map(result=>result.overall).filter((n):n is number=>n!==null);
  const average=scored.length?(scored.reduce((a,b)=>a+b,0)/scored.length).toFixed(2):'—';
  const visible=records.filter(r=>(kind==='all'||kind===r.type)&&
    `${r.company.organizationName} ${r.company.industry}`.toLowerCase().includes(search.trim().toLowerCase()));
  const setReview=async(id:string,ready:boolean)=>{
    setWorking(id);setError('');
    try{
      // A release must contain the latest persisted consultant edits.
      // Publication happens before the release flag becomes visible to clients.
      if(ready)await publishConsultantReport(id);
      await setCloudReviewStatus(id,ready);
      // Send as soon as the server confirms release. A subsequent dashboard
      // refresh failure must not prevent a released client from being notified.
      let notificationWarning='';
      if(ready){
        try{await dispatchCloudNotifications(id,'release');}
        catch(e){notificationWarning=`Findings are released, but the client email needs retry: ${e instanceof Error?e.message:'Unknown error'}`;}
      }
      try{await refreshAssessments();}
      finally{await reloadNotifications().catch(()=>{});}
      if(notificationWarning)setError(notificationWarning);
    }
    catch(e){setError(e instanceof Error?e.message:'Could not update review status.');}
    finally{setWorking(null);}
  };
  const retryNotifications=async(id:string,action:'submission'|'release')=>{
    setWorking(id);setError('');
    try{await dispatchCloudNotifications(id,action);await reloadNotifications();await refreshAssessments();}
    catch(e){setError(e instanceof Error?e.message:'Could not send notification.');await reloadNotifications().catch(()=>{});}
    finally{setWorking(null);}
  };
  const refresh=async()=>{setRefreshing(true);setError('');try{await refreshAssessments();await reloadNotifications();}catch(e){setError(e instanceof Error?e.message:'Unable to refresh status.');}finally{setRefreshing(false);}};
  const openSample=async()=>{
    try{await seedDemo();navigate('/results/demo-riverbend-detailed');}
    catch{setError('Unable to open the example assessment. Please refresh this page and try again.');}
  };
  const report=async(id:string)=>{
    const record=records.find(r=>r.id===id);if(!record)return;
    try{setError('');await downloadReport(record,backendEnabled&&!admin?'client':'admin');}
    catch{setError('The report could not be generated. Please try again.');}
  };
  return <div className="space-y-6">
    <PageHeading eyebrow={backendEnabled?(admin?'ADMIN / ASSESSMENT OVERVIEW':'MY ACCOUNT / ASSESSMENTS'):'CONSULTANT VIEW / ASSESSMENT OVERVIEW'} title={backendEnabled?(admin?'All client assessments':'My assessments'):'Business assessment overview'}
      description={backendEnabled?(admin?'Review assessments submitted by every registered client.':'Review only the assessments saved under your account.'): 'Explore business readiness, review individual assessments, and see where consultants can focus next.'}
      action={!admin&&!user?.organization?<button className="btn-primary" onClick={()=>navigate('/assess')}><ClipboardCheck size={18}/>New assessment</button>:undefined}/>
    {error&&<InfoBanner tone="warning">{error}</InfoBanner>}
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[
      {label:'Assessments',value:records.length,icon:Building2,sub:backendEnabled?'In your account':'In this browser'},
      {label:'Submitted',value:completed.length,icon:ClipboardCheck,sub:backendEnabled&&!admin?'Awaiting or completed consultant review':'Submitted assessments'},
      {label:'Answered drafts',value:records.filter(r=>r.stage==='draft'&&!r.isDemo&&getDraftSummary(r).answered>0).length,icon:ChartNoAxesColumnIncreasing,sub:'Saved progress available'},
      {label:backendEnabled&&!admin?'Released report average':'Average maturity',value:average,icon:TrendingUp,sub:backendEnabled&&!admin?'Only consultant-released findings':'Completed assessments · out of 5'}
    ].map(({label,value,icon:Icon,sub})=><div key={label} className="panel p-5">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold muted"><span>{label}</span><Icon size={19} className="text-brand-600 dark:text-sky-300"/></div>
      <div className="text-3xl font-extrabold mt-5 text-navy-900 dark:text-white">{value}</div><div className="muted text-xs mt-2">{sub}</div>
    </div>)}</div>
    <section className="panel p-5 sm:p-7">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="min-w-0 flex-1"><h2 className="section-title">Assessment records</h2><p className="muted text-sm mt-2">{backendEnabled&&!admin?'Completed assessments are reviewed by TSG before findings and reports are released.':'Review results, findings and improvement plans. Mark submissions ready when your consultant review is complete.'}</p></div>
        <div className="flex flex-wrap items-start gap-2 shrink-0">
          {backendEnabled&&<button className="btn-secondary" disabled={refreshing} onClick={()=>void refresh()}>{refreshing?'Refreshing…':'Refresh status'}</button>}
          {(!backendEnabled||admin)&&<button className="btn-secondary" onClick={()=>void openSample()}>View example assessment<ArrowRight size={17}/></button>}
        </div>
      </div>
      <div className="grid sm:grid-cols-[1fr_auto] gap-3 my-6">
        <div className="relative"><Search size={18} className="absolute left-3 top-3.5 text-slate-400"/><input className="input pl-10" aria-label="Search assessments" placeholder="Search organization or industry" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="input sm:w-44" aria-label="Filter assessment type" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All assessments</option><option value="quick">Historical Quick</option><option value="detailed">Business Assessment / Detailed</option></select>
      </div>
      <div className="space-y-3">{visible.map(r=>{
        const released=mayViewFindings(r,backendEnabled,admin);
        const result=released?analyzeAssessment(r):null;
        return <article key={r.id} className="soft-panel min-w-0 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-lg leading-snug break-words text-navy-900 dark:text-white">{r.company.organizationName}</h3>
                {r.isDemo&&<span className="tiny-badge">Example record</span>}
              </div>
              <p className="text-sm muted mt-1 break-words">{r.company.industry} · {r.type==='quick'?'Quick':'Detailed'} assessment</p>
              <p className="text-xs muted mt-2">{r.stage==='submitted'?(backendEnabled&&!admin?(released?'Findings ready':'Submitted · Awaiting consultant review'):'Completed'):'In progress'} · {new Date(r.submittedAt||r.updatedAt).toLocaleDateString()}</p>
            </div>
            {released?<div className="shrink-0 sm:text-right">
              <div className="text-xs muted">Maturity score</div>
              <div className="text-xl font-extrabold text-brand-700 dark:text-sky-300">{result?.overall==null?'—':`${result.overall.toFixed(2)} / 5`}</div>
            </div>:r.stage==='draft'&&admin?<span className="tiny-badge self-start" role="status">In progress</span>:null}
          </div>
          {backendEnabled&&admin&&r.stage==='submitted'&&!r.isDemo&&
            <div className="flex flex-wrap gap-2 items-center rounded-xl bg-white/60 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-700 px-3 py-2.5" aria-label="Email notification status">
              <span className="text-xs font-semibold muted mr-1">Notifications</span>
              {(['client_receipt','admin_submission','client_findings_ready'] as const).map(notificationKind=>{
                const status=notificationStatus(r.id,notificationKind);
                if(!status)return null;
                const label=notificationKind==='client_receipt'?'Client receipt':notificationKind==='admin_submission'?'Admin alert':'Findings email';
                return <span key={notificationKind} className="tiny-badge whitespace-nowrap" title={`${label}: ${status}`}>{label}: {status}</span>;
              })}
            </div>}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 border-t border-slate-200 dark:border-slate-700 pt-4">
            {((r.stage==='draft'&&!admin)||released)&&<button className="btn-primary" onClick={()=>navigate(r.stage==='submitted'?`/results/${r.id}`:getDraftSummary(r).allAnswered?`/assess/review/${r.id}`:`/assess/questions/${r.id}`)}><Eye size={17}/>{r.stage==='submitted'?'Review findings':getDraftSummary(r).allAnswered?'Review & submit':'Continue'}</button>}
            {backendEnabled&&!admin&&r.stage==='submitted'&&!released&&<span className="tiny-badge">Awaiting consultant review</span>}
            {(appConfig.reports.allowAdminDownload||backendEnabled)&&released&&<button className="btn-secondary" onClick={()=>void report(r.id)}><FileDown size={17}/>Report PDF</button>}
            {backendEnabled&&admin&&r.stage==='submitted'&&!r.isDemo&&<>
              {(['client_receipt','admin_submission'] as const).some(notificationKind=>notificationStatus(r.id,notificationKind)&&notificationStatus(r.id,notificationKind)!=='sent')&&
                <button className="btn-secondary" disabled={working===r.id} onClick={()=>void retryNotifications(r.id,'submission')}>Retry submission emails</button>}
              {r.reviewStatus==='ready'&&notificationStatus(r.id,'client_findings_ready')&&notificationStatus(r.id,'client_findings_ready')!=='sent'&&
                <button className="btn-secondary" disabled={working===r.id} onClick={()=>void retryNotifications(r.id,'release')}>Retry findings email</button>}
              <button className="btn-secondary" disabled={working===r.id} onClick={()=>void getStoredReport(r.id).catch(e=>setError(e instanceof Error?e.message:'No stored report'))}>Stored PDF</button>
              <button className="btn-primary" disabled={working===r.id} onClick={()=>void setReview(r.id,r.reviewStatus!=='ready')}>
                {working===r.id?'Working…':r.reviewStatus==='ready'?'Withdraw release':'Mark ready for review'}</button>
            </>}
          </div>
        </article>;
      })}{!visible.length&&<div className="text-center p-10 muted">No matching assessments. Begin a new assessment or adjust your search.</div>}</div>
    </section>
    <p className="text-xs muted">{backendEnabled?'Live account records are protected by Supabase Row Level Security; example assessments are local to this session.':'Records are stored in this browser and are not synchronized or protected by consultant sign-in.'}</p>
  </div>;
}
