import {useMemo,useState} from 'react';
import {CheckCircle2,Search} from 'lucide-react';
import type {AssessmentQuestion} from '../../types/assessment';

/** Shared, bounded question picker for standalone-client and company-team assignments. */
export function QuestionSelectionPicker({questions,selectedIds,target,onChange,idPrefix}:{
  questions:AssessmentQuestion[];selectedIds:string[];target:number;onChange:(ids:string[])=>void;idPrefix:string;
}){
  const [query,setQuery]=useState(''),[process,setProcess]=useState('');
  const selected=new Set(selectedIds);
  const processes=useMemo(()=>[...new Set(questions.map(q=>q.processCategoryName||q.subcategory||'General'))].sort(),[questions]);
  const filtered=questions.filter(q=>{
    const processName=q.processCategoryName||q.subcategory||'General';
    return (!process||process===processName)&&(!query||[q.id,q.question,q.description||'',q.subcategory,q.processCategoryName||'']
      .some(text=>text.toLowerCase().includes(query.trim().toLowerCase())));
  });
  const validTarget=Number.isSafeInteger(target)&&target>=1&&target<=questions.length;
  const ready=validTarget&&selectedIds.length===target&&selectedIds.every(id=>questions.some(q=>q.id===id));
  return <div className="mt-3 rounded-xl border border-brand-200 dark:border-slate-600 bg-white dark:bg-[#132b3e] p-3 space-y-3">
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <h4 className="font-bold text-sm">Choose exact questions</h4>
      <span className={`text-xs font-semibold ${ready?'text-teal-700 dark:text-teal-300':'text-amber-700 dark:text-amber-300'}`}>{selectedIds.length} of {validTarget?target:'—'} selected {ready?'✓':'· selection incomplete'}</span>
    </div>
    <div className="grid sm:grid-cols-2 gap-2">
      <label className="relative"><Search size={15} className="absolute left-2.5 top-3 text-slate-400"/><span className="sr-only">Search questions</span><input className="input pl-8 text-sm" placeholder="Search question or ID" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label><span className="sr-only">Filter by process</span><select className="input text-sm" value={process} onChange={e=>setProcess(e.target.value)}><option value="">All business processes</option>{processes.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
    </div>
    <div className="flex gap-2 flex-wrap items-center">
      <button type="button" className="text-xs font-semibold underline text-brand-700 dark:text-sky-300" onClick={()=>onChange([])}>Clear selections</button>
      <span className="muted text-xs">Showing {filtered.length} of {questions.length} questions. Select exactly the configured count.</span>
    </div>
    <div className="max-h-72 overflow-y-auto space-y-1 pr-1" role="group" aria-label="Published assessment questions">
      {filtered.map(q=>{
        const checked=selected.has(q.id),full=selectedIds.length>=target;
        return <label key={q.id} htmlFor={`${idPrefix}-${q.id}`} className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer ${checked?'border-brand-400 bg-brand-50 dark:bg-[#204761]':'border-slate-200 dark:border-slate-700'} ${!checked&&full?'opacity-55':''}`}>
          <input id={`${idPrefix}-${q.id}`} type="checkbox" className="mt-1" checked={checked} disabled={!checked&&(!validTarget||full)} onChange={e=>onChange(e.target.checked?[...selectedIds,q.id]:selectedIds.filter(id=>id!==q.id))}/>
          <span className="min-w-0"><span className="flex flex-wrap items-center gap-2 text-xs muted"><span className="font-semibold">{q.id}</span><span>{q.processCategoryName||q.subcategory||'General'}</span>{q.domainElementName&&<span>· {q.domainElementName}</span>}</span><span className="block text-sm mt-1 text-slate-900 dark:text-slate-100">{q.question}</span>{(q.conditionalRules?.length??0)>0&&<span className="block text-xs text-amber-700 dark:text-amber-300 mt-1">Conditional question · include its prerequisite question(s)</span>}</span>
          {checked&&<CheckCircle2 size={16} className="text-teal-600 shrink-0 mt-1 ml-auto"/>}
        </label>;
      })}
      {!filtered.length&&<p className="muted text-sm py-3">No matching questions. Clear the search or process filter.</p>}
    </div>
  </div>;
}
