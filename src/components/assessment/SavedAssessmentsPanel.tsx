import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowRight,BookOpenCheck,Clock3,RefreshCw,Save} from 'lucide-react';
import {useAuth} from '../../auth/AuthProvider';
import {useStudioStore} from '../../store/useStudioStore';
import {backendEnabled} from '../../services/supabaseClient';
import {getDraftSummary,getSavedDrafts} from '../../services/draftService';

/** Client-only entry point to existing, autosaved drafts. Never creates an assessment. */
export function SavedAssessmentsPanel({showEmpty=false}:{showEmpty?:boolean}){
  const navigate=useNavigate();
  const {user}=useAuth();
  const records=useStudioStore(s=>s.records);
  const refreshAssessments=useStudioStore(s=>s.refreshAssessments);
  const [refreshing,setRefreshing]=useState(false);
  const [error,setError]=useState('');
  const drafts=getSavedDrafts(records);
  if((backendEnabled&&user?.role!=='client')||(!showEmpty&&!drafts.length))return null;

  const refresh=async()=>{
    if(refreshing)return;
    setRefreshing(true);setError('');
    try{await refreshAssessments();}
    catch(e){setError(e instanceof Error?e.message:'Unable to refresh saved assessments.');}
    finally{setRefreshing(false);}
  };

  return <section className="panel p-5 sm:p-7 border-brand-200 dark:border-sky-800/60" aria-label="Saved assessments">
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-5">
      <div className="flex gap-3 items-start">
        <div className="rounded-xl bg-brand-50 dark:bg-[#1c405b] p-3 shrink-0"><Save size={23} className="text-brand-700 dark:text-sky-300"/></div>
        <div><p className="eyebrow mb-1">PICK UP WHERE YOU LEFT OFF</p>
          <h2 className="section-title">Saved assessments</h2>
          <p className="muted text-sm mt-2">Resume an existing assessment with your answers and last question saved. You don't need to start again.</p>
        </div>
      </div>
      {backendEnabled&&<button type="button" className="btn-secondary shrink-0" disabled={refreshing} onClick={()=>void refresh()} aria-label="Refresh saved assessments">
        <RefreshCw size={16} className={refreshing?'animate-spin':''}/>{refreshing?'Refreshing…':'Refresh drafts'}
      </button>}
    </div>
    {error&&<p className="text-sm text-rose-700 dark:text-rose-300 mb-4" role="alert">{error}</p>}
    {drafts.length?<div className="grid gap-3">{drafts.map(record=>{
      const summary=getDraftSummary(record);
      const readyToReview=summary.allAnswered;
      return <article key={record.id} className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50/70 dark:bg-[#192f43] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-2"><span className="tiny-badge">In progress</span><span className="tiny-badge">{record.type==='quick'?'Quick':'Detailed'} assessment</span></div>
            <h3 className="font-bold text-navy-900 dark:text-white break-words">{record.company.organizationName}</h3>
            <p className="muted text-xs mt-2 flex flex-wrap items-center gap-1.5"><Clock3 size={14}/>
              Last saved {new Date(record.updatedAt).toLocaleString()} · {readyToReview?'Ready for final review':`Resume at question ${summary.resumeQuestion}`}
            </p>
          </div>
          <button type="button" className="btn-primary shrink-0" disabled={!summary.total}
            onClick={()=>navigate(readyToReview?`/assess/review/${record.id}`:`/assess/questions/${record.id}`)}>
            {readyToReview?<><BookOpenCheck size={17}/>Review &amp; submit</>:<>Continue assessment<ArrowRight size={17}/></>}
          </button>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 text-xs font-semibold">
          <span className="muted">{summary.answered} of {summary.total} questions answered</span><span className="text-brand-700 dark:text-sky-300">{summary.percent}% complete</span>
        </div>
        <div className="h-2.5 mt-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-label={`Progress for ${record.company.organizationName}`} aria-valuenow={summary.percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-teal-500" style={{width:`${summary.percent}%`}}/>
        </div>
      </article>;
    })}</div>:<div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 p-5 text-sm muted">
      No unfinished assessments were found in this account. Choose Quick or Detailed below to begin a new one.
    </div>}
  </section>;
}
