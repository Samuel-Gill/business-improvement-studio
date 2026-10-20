import {useState} from 'react';
import {Search,Edit3,Check,RotateCcw,FileCode2} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {assessmentQuestions,QUESTION_BANK_VERSION} from '../data/assessmentQuestions';
import {createQuestionSnapshot,questionBankLabel,validateQuestionBank} from '../services/assessmentService';
import {DOMAIN_KEYS,DOMAIN_LABELS,type QuestionOverride} from '../types/assessment';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
export function QuestionBankPage(){const overrides=useStudioStore(s=>s.overrides),saveOverride=useStudioStore(s=>s.saveQuestionOverride);
  const [domain,setDomain]=useState('all'),[search,setSearch]=useState(''),[editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState<QuestionOverride>({}),[message,setMessage]=useState('');
  const bank=createQuestionSnapshot(overrides),errors=validateQuestionBank(bank),quick=bank.filter(q=>q.quickAssessment).length;
  const filtered=bank.filter(q=>(domain==='all'||q.domain===domain)&&`${q.id} ${q.question} ${q.subcategory}`.toLowerCase().includes(search.toLowerCase()));
  const begin=(q:typeof bank[number])=>{setEditing(q.id);setDraft({question:q.question,weight:q.weight,quickAssessment:q.quickAssessment,required:q.required});};
  const persist=async (id:string)=>{const trial={...overrides,[id]:{...overrides[id],...draft}};
    const configErrors=validateQuestionBank(createQuestionSnapshot(trial));
    if(configErrors.length){setMessage(configErrors.join(' · '));return;}
    await saveOverride(id,draft);setMessage(`Saved local override for ${id}. New assessments will use it; historical snapshots remain unchanged.`);setEditing(null);
  };
  return <div className="space-y-6"><PageHeading eyebrow="ADMIN / ASSESSMENT ENGINE" title="Question bank management" description="Review all questions and make local text, weight, required-field and Quick Assessment selections. Changes affect future assessments only. The versioned source file remains the canonical editable bank."/>
    <InfoBanner>Permanent global changes: edit <code>src/data/assessmentQuestions.ts</code> and increment <code>QUESTION_BANK_VERSION</code>. Browser edits are locally stored overrides; export or move the source file for deployment-wide configuration.</InfoBanner>
    {message&&<InfoBanner>{message}</InfoBanner>}{errors.length>0&&<InfoBanner tone="warning">Configuration errors: {errors.join('; ')}</InfoBanner>}
    <div className="grid sm:grid-cols-3 gap-4"><div className="panel p-5"><p className="muted text-sm">Business Assessment</p><p className="text-3xl font-extrabold mt-2">{bank.filter(q=>q.detailedAssessment).length}</p></div>
      <div className="panel p-5"><p className="muted text-sm">Legacy Quick flag</p><p className="text-3xl font-extrabold mt-2">{quick}</p></div>
      <div className="panel p-5"><p className="muted text-sm">Current question version</p><p className="text-lg font-extrabold mt-3 break-all">{questionBankLabel(overrides)}</p></div></div>
    <div className="panel p-6"><div className="flex flex-col sm:flex-row gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-3.5 text-slate-400" size={17}/><input className="input pl-10" aria-label="Search questions" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a question or category"/></div>
      <select className="input sm:w-60" aria-label="Filter question domain" value={domain} onChange={e=>setDomain(e.target.value)}><option value="all">All domains</option>{DOMAIN_KEYS.map(d=><option key={d} value={d}>{DOMAIN_LABELS[d]}</option>)}</select></div></div>
    <div className="space-y-3">{filtered.map(q=><div className="panel p-5 sm:p-6" key={q.id}>
      {editing===q.id?<div className="space-y-4"><div className="eyebrow">Editing {q.id}</div><div><label className="field-label" htmlFor={`text-${q.id}`}>Question wording</label><textarea id={`text-${q.id}`} className="input min-h-24" maxLength={500} value={draft.question||''} onChange={e=>setDraft({...draft,question:e.target.value})}/></div>
        <div className="grid md:grid-cols-3 gap-4"><div><label className="field-label" htmlFor={`weight-${q.id}`}>Scoring weight (0.1–10)</label><input className="input" id={`weight-${q.id}`} type="number" min="0.1" max="10" step="0.1" value={draft.weight??1} onChange={e=>setDraft({...draft,weight:Number(e.target.value)})}/></div>
          <label className="flex items-center gap-3 text-sm font-semibold"><input className="w-5 h-5 accent-brand-600" type="checkbox" checked={draft.quickAssessment||false} onChange={e=>setDraft({...draft,quickAssessment:e.target.checked})}/>Legacy Quick flag</label>
          <label className="flex items-center gap-3 text-sm font-semibold"><input className="w-5 h-5 accent-brand-600" type="checkbox" checked={draft.required||false} onChange={e=>setDraft({...draft,required:e.target.checked})}/>Required to submit</label></div>
        <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={()=>void persist(q.id)}><Check size={17}/>Save local override</button><button className="btn-secondary" onClick={()=>setEditing(null)}>Cancel</button>
          <button className="btn-ghost" onClick={()=>{void saveOverride(q.id,{question:assessmentQuestions.find(x=>x.id===q.id)!.question,weight:assessmentQuestions.find(x=>x.id===q.id)!.weight,quickAssessment:assessmentQuestions.find(x=>x.id===q.id)!.quickAssessment,required:assessmentQuestions.find(x=>x.id===q.id)!.required});setEditing(null);}}><RotateCcw size={16}/>Restore original values</button></div></div>:
        <div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap gap-2 items-center mb-3"><span className="tiny-badge">{q.id}</span><span className="tiny-badge">{DOMAIN_LABELS[q.domain]}</span><span className="tiny-badge">{q.subcategory}</span>{q.quickAssessment&&<span className="tiny-badge">LEGACY QUICK</span>}{q.required&&<span className="tiny-badge">Required</span>}</div>
          <h3 className="font-semibold text-navy-900 dark:text-white leading-relaxed">{q.question}</h3><p className="muted text-xs mt-2">{q.responseType} · Weight {q.weight} · {q.scoringRule==='informational'?'Informational (unscored)':q.reverseScored?'Reverse-scored':'Standard-scored'}</p></div>
          <button className="btn-ghost !px-3 shrink-0 !min-h-10 text-sm" onClick={()=>begin(q)}><Edit3 size={17}/><span className="hidden sm:inline">Edit</span></button></div>}
    </div>)}</div>
    <div className="panel p-6 flex items-start gap-4"><FileCode2 className="text-brand-600 dark:text-sky-300 shrink-0" size={26}/><div><h3 className="font-bold">How to add or remove questions</h3><p className="muted text-sm mt-2 leading-relaxed">Add a tuple with a new immutable ID in <code>src/data/assessmentQuestions.ts</code>. You can reorder complete tuples without changing their IDs. Never reuse retired IDs; historical assessments keep their original question snapshots. Scoring logic is in <code>src/services/scoringService.ts</code>. Base bank version: {QUESTION_BANK_VERSION}.</p></div></div>
  </div>;
}
