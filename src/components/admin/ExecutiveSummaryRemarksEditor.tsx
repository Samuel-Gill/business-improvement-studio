import {useState} from 'react';
import {Save,RefreshCw} from 'lucide-react';
import type {AssessmentRecord} from '../../types/assessment';
import {saveCloudExecutiveSummaryRemarks} from '../../services/cloudService';
import {useStudioStore} from '../../store/useStudioStore';
import {InfoBanner} from '../ui/Elements';

const MAX_REMARKS=4000;
/** Only mounted in the authenticated TSG administrator's submitted results view.
 * The RPC independently enforces the same role and release restrictions. */
export function ExecutiveSummaryRemarksEditor({record}:{record:AssessmentRecord}){
  const saved=record.executiveSummaryRemarks||'';
  const revision=record.recommendationRevision||0;
  const [draft,setDraft]=useState<{text:string;revision:number}|null>(null);
  const [saving,setSaving]=useState(false),[needsRefresh,setNeedsRefresh]=useState(false);
  const [notice,setNotice]=useState(''),[error,setError]=useState('');
  const refresh=useStudioStore(s=>s.refreshAssessments);
  const value=draft?.text??saved;
  const locked=record.reviewStatus==='ready';
  const stale=draft!==null&&draft.revision!==revision;
  const changed=value!==saved;
  const reload=async()=>{
    if(changed&&!needsRefresh&&!window.confirm('Discard unsaved Executive Summary remarks and reload the saved version?'))return;
    setSaving(true);setError('');setNotice('');
    try{await refresh();setDraft(null);setNeedsRefresh(false);setNotice('Saved remarks reloaded.');}
    catch{setError('Could not reload the saved review. Please retry.');}
    finally{setSaving(false);}
  };
  const persist=async()=>{
    if(locked||stale||needsRefresh||saving||!changed||value.length>MAX_REMARKS)return;
    setSaving(true);setError('');setNotice('');
    try{
      await saveCloudExecutiveSummaryRemarks(record.id,value,draft?.revision??revision);
      try{await refresh();setDraft(null);setNotice('Executive Summary remarks saved. They will be included in the next generated and released PDF.');}
      catch{setNeedsRefresh(true);setError('Remarks were saved, but the review could not be refreshed. Reload the saved remarks before making another edit.');}
    }catch(e){setError(e instanceof Error?e.message:'Unable to save the remarks. Reload the review if it was updated elsewhere.');}
    finally{setSaving(false);}
  };
  return <section className="panel p-6 sm:p-8 space-y-4" aria-labelledby="executive-summary-remarks-title">
    <div><h2 id="executive-summary-remarks-title" className="section-title">Executive Summary Remarks</h2>
      <p className="muted text-sm mt-2">Add consultant observations, context, and management recommendations for this assessment. Saved remarks appear under Consultant Remarks in the Executive Summary of the PDF and are shared with the client when findings are released.</p></div>
    <InfoBanner tone={locked?'warning':'info'}>{locked?'This report has already been released. Withdraw release from the assessment overview before editing, then release the updated report again.':'These remarks are client-facing once released. Do not include private internal notes. Only saved remarks are included in downloaded reports.'}</InfoBanner>
    <div><label className="field-label" htmlFor="executive-summary-remarks">Consultant comments or remarks</label>
      <textarea id="executive-summary-remarks" className="input" rows={5} maxLength={MAX_REMARKS} value={value}
        disabled={saving||locked||needsRefresh||stale} placeholder="Enter your executive summary remarks…"
        onChange={e=>{setDraft({text:e.target.value,revision:draft?.revision??revision});setNotice('');setError('');}}/>
      <div className="flex flex-wrap justify-between gap-2 text-xs muted mt-2"><span>{changed?'Unsaved changes':saved?'Saved remarks':'No remarks saved yet'}</span><span>{value.length}/{MAX_REMARKS} characters</span></div></div>
    {stale&&<InfoBanner tone="warning">This review was updated elsewhere. Reload the saved version before editing.</InfoBanner>}
    <div aria-live="polite">{error&&<InfoBanner tone="warning">{error}</InfoBanner>}{notice&&<InfoBanner tone="success">{notice}</InfoBanner>}</div>
    {!locked&&<div className="flex flex-wrap gap-2"><button type="button" className="btn-primary" disabled={saving||stale||needsRefresh||!changed||value.length>MAX_REMARKS} onClick={()=>void persist()}><Save size={17}/>{saving?'Working…':'Save Executive Summary Remarks'}</button>
      <button type="button" className="btn-secondary" disabled={saving} onClick={()=>void reload()}><RefreshCw size={17}/>Reload saved remarks</button></div>}
  </section>;
}
