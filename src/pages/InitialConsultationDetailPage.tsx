import {useCallback,useEffect,useState} from 'react';
import {Link,useLocation,useNavigate,useParams} from 'react-router-dom';
import {ArrowLeft,CheckCircle2,Save,Trash2} from 'lucide-react';
import {InfoBanner,PageHeading} from '../components/ui/Elements';
import {ConsultationDownloadButton} from '../components/admin/ConsultationDownloadButton';
import {deleteInitialConsultation,readConsultationAudit,readInitialConsultation,saveConsultationItem,saveConsultationReview,studioError} from '../services/consultationService';
import {CONSULTATION_STATUS_LABELS,type ConsultationAuditEntry,type ConsultationItem,type ConsultationStatus,type InitialConsultation} from '../types/consultation';

function ItemEditor({item,onSaved,onDirty}:{item:ConsultationItem;onSaved:(result:{item:ConsultationItem;consultation:InitialConsultation})=>void;onDirty:(id:string,dirty:boolean)=>void}){
  const [remarks,setRemarks]=useState(item.consultant_remarks),[score,setScore]=useState(item.consultant_score===null?'':String(item.consultant_score)),[reviewed,setReviewed]=useState(item.review_status==='reviewed');
  const [saving,setSaving]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
  const dirty=remarks!==item.consultant_remarks||score!==(item.consultant_score===null?'':String(item.consultant_score))||reviewed!==(item.review_status==='reviewed');
  useEffect(()=>{onDirty(item.id,dirty);},[item.id,dirty,onDirty]);
  const save=async()=>{
    setSaving(true);setError('');setSaved(false);
    try{onSaved(await saveConsultationItem(item,remarks,score===''?null:Number(score),reviewed));setSaved(true);}
    catch(e){setError(studioError(e,'Unable to save this review. Your edits remain in this form.'));}finally{setSaving(false);}
  };
  return <article className="panel p-5 sm:p-6 space-y-4">
    <div className="flex flex-wrap gap-2"><span className="tiny-badge">Question {item.position}{item.question_ref?` · ${item.question_ref}`:''}</span>{item.topic&&<span className="tiny-badge">{item.topic}</span>}<span className="tiny-badge">{item.review_status==='reviewed'?'Reviewed':'Pending review'}</span></div>
    <h3 className="font-bold whitespace-pre-wrap break-words">{item.question_text}</h3>
    <div className="soft-panel p-4"><p className="text-xs font-bold uppercase tracking-wide text-brand-700 dark:text-sky-300 mb-2">Original client answer</p><p className="text-sm whitespace-pre-wrap break-words">{item.original_answer||'No answer provided'}</p></div>
    {item.imported_notes&&<div><h4 className="text-sm font-semibold">Imported notes</h4><p className="muted text-sm whitespace-pre-wrap break-words mt-1">{item.imported_notes}</p></div>}
    <label className="field-label">Consultant remarks<textarea rows={3} maxLength={20000} disabled={saving} className="input mt-2" value={remarks} onChange={e=>{setRemarks(e.target.value);setSaved(false);}}/></label>
    <div className="flex flex-wrap items-end gap-4"><label className="field-label min-w-64 flex-1">Consultant rating<select className="input mt-2" disabled={saving} value={score} onChange={e=>{setScore(e.target.value);setSaved(false);}}><option value="">N/A — Not Scored</option>{['Critical / Not Established','Developing','Needs Improvement','Established','Optimized'].map((label,index)=><option key={label} value={index+1}>{index+1} — {label}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm pb-4"><input type="checkbox" checked={reviewed} disabled={saving} onChange={e=>{setReviewed(e.target.checked);setSaved(false);}}/>Question reviewed</label>
      <button type="button" className="btn-primary mb-2" disabled={saving||!dirty} onClick={()=>void save()}><Save size={16}/>{saving?'Saving…':'Save review'}</button></div>
    {error&&<p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    <p role="status" className="muted text-xs">{dirty?'Unsaved changes':saved?'Review saved':item.reviewed_at?`Reviewed ${new Date(item.reviewed_at).toLocaleString()}`:'Remarks and rating are optional. Save to record your review.'} · Revision {item.revision}</p>
  </article>;
}
export function InitialConsultationDetailPage(){
  const {id}=useParams();const location=useLocation();const navigate=useNavigate();
  const [record,setRecord]=useState<InitialConsultation|null>(null),[items,setItems]=useState<ConsultationItem[]>([]),[audit,setAudit]=useState<ConsultationAuditEntry[]>([]);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[saving,setSaving]=useState(false),[search,setSearch]=useState(''),[pending,setPending]=useState(false),[page,setPage]=useState(0);
  const [observations,setObservations]=useState(''),[status,setStatus]=useState<ConsultationStatus>('imported'),[dirtyIds,setDirtyIds]=useState<Set<string>>(new Set());
  const [confirmingDelete,setConfirmingDelete]=useState(false),[deleteText,setDeleteText]=useState(''),[deleting,setDeleting]=useState(false);
  const state=location.state as {duplicate?:boolean;imported?:boolean}|null;
  const load=async()=>{
    setLoading(true);setError('');
    try{const data=await readInitialConsultation(id||'');setRecord(data.consultation);setItems(data.items);setObservations(data.consultation.observations);setStatus(data.consultation.status);setDirtyIds(new Set());setAudit(await readConsultationAudit(id||''));}
    catch(e){setError(studioError(e,'Unable to load consultation.'));}finally{setLoading(false);}
  };
  useEffect(()=>{setConfirmingDelete(false);setDeleteText('');void load();},[id]);
  const summaryDirty=!!record&&(observations!==record.observations||status!==record.status);
  const unsaved=dirtyIds.size>0||summaryDirty;
  useEffect(()=>{const warn=(event:BeforeUnloadEvent)=>{if(unsaved){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn);},[unsaved]);
  const onDirty=useCallback((itemId:string,dirty:boolean)=>setDirtyIds(previous=>{if(previous.has(itemId)===dirty)return previous;const next=new Set(previous);if(dirty)next.add(itemId);else next.delete(itemId);return next;}),[]);
  if(loading)return <div className="panel p-8" role="status">Loading consultation…</div>;
  if(!record)return <div role="alert" className="panel p-8 space-y-4"><p>{error||'Consultation not found.'}</p><Link className="btn-secondary" to="/admin/consultations">Back to consultations</Link></div>;
  const filtered=items.filter(item=>(!pending||item.review_status!=='reviewed')&&`${item.question_ref} ${item.question_text} ${item.original_answer} ${item.topic}`.toLowerCase().includes(search.trim().toLowerCase()));
  const displayPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/20)-1));
  const saveSummary=async()=>{
    setSaving(true);setError('');setMessage('');
    try{const result=await saveConsultationReview(record,observations,status);setRecord(result);setStatus(result.status);setMessage('Consultation summary saved.');void readConsultationAudit(record.id).then(setAudit).catch(()=>setMessage('Consultation summary saved. Review history could not be refreshed; reload to retry.'));}
    catch(e){setError(studioError(e,'Unable to save the summary.'));}finally{setSaving(false);}
  };
  const removeConsultation=async()=>{
    if(deleting||saving||unsaved||deleteText!=='DELETE'||!record)return;
    setDeleting(true);setError('');setMessage('');
    try{
      await deleteInitialConsultation(record.id,record.revision);
      navigate('/admin/consultations',{replace:true,state:{deletedConsultation:record.title}});
    }catch(e){
      setError(studioError(e,'Unable to delete this consultation. No data was removed. Reload and try again.'));
      setConfirmingDelete(false);setDeleteText('');setDeleting(false);
    }
  };
  const leavePage=()=>!unsaved||window.confirm('Some review edits have not been saved. Leave this page?');
  return <div className="max-w-6xl space-y-6">
    <Link className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 dark:text-sky-300" to="/admin/consultations" onClick={e=>{if(!leavePage())e.preventDefault();}}><ArrowLeft size={16}/>Initial Consultations</Link>
    <PageHeading eyebrow="ADMIN / CONSULTATION REVIEW" title={record.title} description={`${record.original_client_name} · ${record.original_username} · ${record.original_organization_name||'Organization not provided'}`} action={<div className="flex flex-wrap items-start gap-2"><button type="button" className="btn-secondary" disabled={saving||deleting} onClick={()=>{if(leavePage())void load();}}>Reload saved review</button><ConsultationDownloadButton key={record.id} id={record.id} disabled={unsaved||saving||deleting||record.id!==id}/></div>}/>
    {state?.imported&&<InfoBanner tone="success">{state.duplicate?'This identical consultation already exists. Its original record and saved review are shown below.':'Consultation imported successfully. Questions and answers are securely saved.'}</InfoBanner>}
    {error&&<div role="alert"><InfoBanner tone="warning">{error}</InfoBanner></div>}{message&&<div role="status"><InfoBanner tone="success">{message}</InfoBanner></div>}
    {unsaved&&<InfoBanner tone="warning">You have unsaved review changes. Use the question and summary Save buttons before leaving or downloading Excel.</InfoBanner>}
    <p className="text-xs muted">Download Excel includes all saved questions, original answers, ratings, remarks and the consultant summary, regardless of the filters below. Internal TSG use only.</p>
    <section className="panel p-5 space-y-4"><div className="flex flex-wrap gap-2"><span className="tiny-badge">{CONSULTATION_STATUS_LABELS[record.status]}</span><span className="tiny-badge">Import complete</span>{record.industry&&<span className="tiny-badge">{record.industry}</span>}</div>
      <div className="grid sm:grid-cols-3 gap-4 text-sm"><div><span className="muted">Consultation date</span><p className="font-semibold mt-1">{record.consultation_date}</p></div><div><span className="muted">Imported</span><p className="font-semibold mt-1">{new Date(record.created_at).toLocaleString()}</p></div><div><span className="muted">Source</span><p className="font-semibold mt-1 break-words">{record.source_filename} · {record.source_worksheet}</p></div></div>
    </section>
    <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">{[{label:'Questions imported',value:record.item_count},{label:'With answers',value:record.answered_count},{label:'Reviewed',value:record.reviewed_count},{label:'Scored',value:record.scored_count},{label:'Average rating',value:record.average_score===null?'—':`${Number(record.average_score).toFixed(2)} / 5`}].map(kpi=><div className="panel p-4" key={kpi.label}><p className="muted text-xs">{kpi.label}</p><p className="text-2xl font-extrabold mt-3">{kpi.value}</p></div>)}</div>
    <section className="panel p-5 space-y-4"><h2 className="section-title">Consultant summary</h2><p className="muted text-sm">{record.item_count-record.reviewed_count} questions remain unreviewed. Ratings do not affect formal assessment maturity scores. Editing a reviewed question reopens the consultation and records an audit event.</p>
      <label className="field-label">General consultant observations<textarea rows={4} className="input mt-2" maxLength={20000} value={observations} onChange={e=>setObservations(e.target.value)}/></label>
      <div className="flex flex-wrap items-end gap-3"><label className="field-label flex-1 min-w-48">Review status<select className="input mt-2" value={status} onChange={e=>setStatus(e.target.value as ConsultationStatus)}>{Object.entries(CONSULTATION_STATUS_LABELS).map(([value,label])=><option key={value} value={value} disabled={value==='reviewed'&&record.reviewed_count!==record.item_count}>{label}</option>)}</select></label><button className="btn-primary mb-2" disabled={saving||!summaryDirty||dirtyIds.size>0} onClick={()=>void saveSummary()}><CheckCircle2 size={17}/>{saving?'Saving…':'Save summary'}</button></div>
    </section>
    <div className="flex flex-wrap gap-3 items-center"><input className="input flex-1 min-w-48" aria-label="Search consultation items" placeholder="Search question, answer or topic" value={search} disabled={dirtyIds.size>0} onChange={e=>{setSearch(e.target.value);setPage(0);}}/><label className="flex gap-2 text-sm"><input type="checkbox" checked={pending} disabled={dirtyIds.size>0} onChange={e=>{setPending(e.target.checked);setPage(0);}}/>Unreviewed only</label></div>
    <div className="space-y-4">{filtered.slice(displayPage*20,displayPage*20+20).map(item=><ItemEditor key={item.id} item={item} onDirty={onDirty} onSaved={result=>{onDirty(result.item.id,false);setItems(previous=>previous.map(row=>row.id===result.item.id?result.item:row));setRecord(previous=>previous&&previous.revision>result.consultation.revision?previous:result.consultation);setStatus(current=>current===record.status?result.consultation.status:current);void readConsultationAudit(record.id).then(setAudit).catch(()=>{});}}/>)}{!filtered.length&&<div className="panel p-6 muted">No questions match these filters.</div>}</div>
    {filtered.length>20&&<div className="flex flex-wrap gap-3 items-center"><button className="btn-secondary" disabled={!displayPage||dirtyIds.size>0} onClick={()=>setPage(displayPage-1)}>Previous questions</button><span className="text-sm muted">{displayPage*20+1}–{Math.min(displayPage*20+20,filtered.length)} of {filtered.length}</span><button className="btn-secondary" disabled={(displayPage+1)*20>=filtered.length||dirtyIds.size>0} onClick={()=>setPage(displayPage+1)}>Next questions</button></div>}
    <section className="panel border border-rose-300 dark:border-rose-800 p-5 space-y-3" aria-label="Delete consultation">
      <h2 className="section-title text-rose-700 dark:text-rose-300">Delete consultation</h2>
      <p className="text-sm muted">Permanently remove this consultation, all {record.item_count} imported questions and answers, consultant remarks, scores, and review history. This cannot be undone. The client's formal assessments and other consultations will not be affected. You may then re-import the same Excel for this client.</p>
      {!confirmingDelete?
        <button type="button" className="btn-secondary text-rose-700 dark:text-rose-300" disabled={saving||deleting||unsaved} onClick={()=>{setConfirmingDelete(true);setDeleteText('');}}><Trash2 size={17}/>Delete consultation…</button>:
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 p-4 space-y-3">
          <p className="text-sm font-semibold">You are deleting “{record.title}” for {record.original_client_name} ({record.original_username}). Type DELETE to confirm permanent removal of this consultation and its entire review history.</p>
          <label className="field-label" htmlFor="confirm-consultation-deletion">Confirmation text<input id="confirm-consultation-deletion" className="input mt-2" autoComplete="off" spellCheck={false} value={deleteText} disabled={deleting} placeholder="Type DELETE" onChange={event=>setDeleteText(event.target.value)}/></label>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-secondary" disabled={deleting} onClick={()=>{setConfirmingDelete(false);setDeleteText('');}}>Cancel</button>
            <button type="button" className="btn-primary bg-rose-700 hover:bg-rose-800" disabled={deleting||saving||unsaved||deleteText!=='DELETE'} onClick={()=>void removeConsultation()}><Trash2 size={17}/>{deleting?'Deleting…':'Permanently delete consultation'}</button>
          </div>
        </div>
      }
      {unsaved&&<p className="text-xs text-rose-700 dark:text-rose-300">Save or discard unsaved review changes before deleting.</p>}
    </section>
    <details className="panel p-5"><summary className="cursor-pointer font-bold">Recent review history ({audit.length} most recent events)</summary><p className="text-xs muted mt-2">Complete previous and new values are retained in the administrator-only audit table.</p><ul className="mt-4 space-y-2 text-xs muted">{audit.map(entry=><li className="break-words" key={entry.id}>{new Date(entry.changed_at).toLocaleString()} · {entry.action.replaceAll('_',' ')}{entry.item_id?` · Question ${items.find(item=>item.id===entry.item_id)?.position||entry.item_id}`:''} · Administrator {entry.actor_id}</li>)}</ul></details>
  </div>;
}
