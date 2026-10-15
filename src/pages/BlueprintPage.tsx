import {useAuth} from '../auth/AuthProvider';
import {backendEnabled} from '../services/supabaseClient';
import {mayViewFindings} from '../services/reviewAccess';
import {useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {ArrowRight,Edit3,Save,CheckCircle2,Clock3} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {getRecommendations} from '../services/recommendationService';
import {DOMAIN_LABELS,type Recommendation} from '../types/assessment';
import {PageHeading,PriorityBadge,InfoBanner} from '../components/ui/Elements';
import {isPresentationMode} from '../config/appConfig';
const timeframes:Recommendation['timeframe'][]=['0–30 days','31–60 days','61–90 days','Longer term'];
export function BlueprintPage(){const {user}=useAuth();const {id}=useParams(),navigate=useNavigate(),records=useStudioStore(s=>s.records),save=useStudioStore(s=>s.updateRecord);
  const record=records.find(r=>r.id===id)||records.find(r=>r.stage==='submitted');const [editing,setEditing]=useState<string|null>(null);
  const [draft,setDraft]=useState<Partial<Recommendation>>({});const [phase,setPhase]=useState('all');
  if(!record)return <div className="panel p-8">No assessment found. <button onClick={()=>navigate('/admin')} className="underline text-brand-700 dark:text-sky-300">Visit the workspace</button></div>;
  if(!mayViewFindings(record,backendEnabled,user?.role==='admin'))return <div className="panel p-8"><h1 className="text-xl font-bold">Findings pending consultant review</h1><p className="muted mt-3">Your assessment is safely submitted. Findings, analysis and report downloads become available once TSG marks the report ready for review.</p><button className="btn-primary mt-5" onClick={()=>navigate('/my-assessments')}>Back to my assessments</button></div>;
  const list=getRecommendations(record).filter(r=>phase==='all'||r.timeframe===phase);
  const begin=(r:Recommendation)=>{setEditing(r.id);setDraft({action:r.action,suggestedOwner:r.suggestedOwner,timeframe:r.timeframe,status:r.status||'Proposed'});};
  const persist=async (id:string)=>{await save({...record,recommendationEdits:{...(record.recommendationEdits||{}),[id]:{...(record.recommendationEdits?.[id]||{}),...draft}}});setEditing(null);};
  return <div className="space-y-6"><PageHeading eyebrow="IMPROVEMENT BLUEPRINT" title="From insight to action" description={`A prioritized, editable plan for ${record.company.organizationName}. Suggested owners and timelines are starting points for consultant review.`}
    action={<button className="btn-secondary" onClick={()=>navigate(`/results/${record.id}`)}>Back to results<ArrowRight size={17}/></button>}/>
    {record.isDemo&&<InfoBanner tone="warning">Example assessment for {record.company.organizationName}: recommendations use fictional responses.{isPresentationMode&&' Changes are saved in this browser.'}</InfoBanner>}
    <InfoBanner>Use the Edit action to revise responsibilities, timeframes and recommendations. All proposals remain unverified until an authorized consultant validates them with the organization. Changes are saved with this assessment in the current browser.</InfoBanner>
    <div className="grid md:grid-cols-4 gap-3">{timeframes.map((t,i)=>{const count=getRecommendations(record).filter(r=>r.timeframe===t).length;return <button key={t} onClick={()=>setPhase(phase===t?'all':t)} aria-pressed={phase===t} className={`rounded-xl p-5 border text-left ${phase===t?'border-brand-600 bg-[#e7f3ff] dark:bg-[#204664]':'panel'}`}>
        <div className="text-xs font-semibold muted">PHASE {i+1}</div><div className="font-bold mt-2">{t}</div><div className="text-sm muted mt-2">{count} recommended actions</div></button>})}</div>
    <div className="flex flex-wrap justify-between items-center gap-3"><h2 className="section-title">Action register</h2><button className="text-sm text-brand-700 dark:text-sky-300 underline" onClick={()=>setPhase('all')}>Show all phases</button></div>
    <div className="space-y-4">{list.map((r,i)=><article key={r.id} className="panel p-5 sm:p-7">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-4"><div className="flex flex-wrap items-center gap-2"><span className="tiny-badge">{String(i+1).padStart(2,'0')} · {record.domainNames?.[r.domain]||DOMAIN_LABELS[r.domain]||r.domain}</span><PriorityBadge priority={r.priority}/><span className="tiny-badge">{r.status||'Proposed'}</span></div><button className="btn-ghost !min-h-9 !py-1 !px-3 text-sm" onClick={()=>editing===r.id?setEditing(null):begin(r)}><Edit3 size={16}/>{editing===r.id?'Cancel edit':'Edit action'}</button></div>
      {editing===r.id?<div className="space-y-4"><div><label className="field-label" htmlFor={`action-${r.id}`}>Recommended action</label><textarea id={`action-${r.id}`} maxLength={1200} rows={3} value={draft.action||''} className="input" onChange={e=>setDraft({...draft,action:e.target.value})}/></div>
        <div className="grid sm:grid-cols-3 gap-4"><div><label className="field-label" htmlFor={`owner-${r.id}`}>Suggested owner</label><input id={`owner-${r.id}`} maxLength={100} className="input" value={draft.suggestedOwner||''} onChange={e=>setDraft({...draft,suggestedOwner:e.target.value})}/></div>
          <div><label className="field-label" htmlFor={`time-${r.id}`}>Timeframe</label><select id={`time-${r.id}`} className="input" value={draft.timeframe} onChange={e=>setDraft({...draft,timeframe:e.target.value as Recommendation['timeframe']})}>{timeframes.map(t=><option key={t}>{t}</option>)}</select></div>
          <div><label className="field-label" htmlFor={`status-${r.id}`}>Status</label><select id={`status-${r.id}`} className="input" value={draft.status||'Proposed'} onChange={e=>setDraft({...draft,status:e.target.value as Recommendation['status']})}>{['Proposed','In progress','Done'].map(t=><option key={t}>{t}</option>)}</select></div></div>
        <div><button className="btn-primary" disabled={!draft.action?.trim()} onClick={()=>void persist(r.id)}><Save size={17}/>Save to this assessment</button></div></div>:
        <><h3 className="font-bold text-lg leading-relaxed">{r.action}</h3><p className="muted text-sm mt-3">{r.expectedOutcome}</p>
          <div className="grid sm:grid-cols-3 gap-3 mt-5"><div className="soft-panel p-4"><div className="text-xs muted">Timeframe / owner</div><div className="font-semibold text-sm mt-1">{r.timeframe}<br/>{r.suggestedOwner}</div></div>
            <div className="soft-panel p-4"><div className="text-xs muted">Impact / effort</div><div className="font-semibold text-sm mt-1">{r.impact} impact · {r.effort} effort</div></div>
            <div className="soft-panel p-4"><div className="text-xs muted">Success indicator</div><div className="font-semibold text-sm mt-1">{r.successIndicator}</div></div></div>
          <details className="text-sm mt-5"><summary className="font-semibold cursor-pointer text-brand-700 dark:text-sky-300">Supporting response and confidence</summary><p className="muted mt-3">{r.evidence}</p><p className="muted mt-2">Confidence: {r.confidence}. Human review required.</p></details></>}
    </article>)}{!list.length&&<div className="panel text-center p-10"><CheckCircle2 className="mx-auto text-teal-600"/><p className="font-semibold mt-3">No proposed actions in this phase</p><p className="muted text-sm mt-2">Check another timeframe or questionnaire coverage.</p></div>}</div>
    <div className="text-xs muted flex gap-2 items-start"><Clock3 size={15} className="shrink-0"/>The improvement roadmap is a suggested planning tool, not a promise of results or a substitute for professional advice.</div>
  </div>;
}
