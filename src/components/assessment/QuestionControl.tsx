import {useEffect,useState} from 'react';
import {Check,ChevronDown,MessageSquareText} from 'lucide-react';
import type {Answer,AnswerValue,AssessmentQuestion,EvidenceLevel} from '../../types/assessment';
import {appConfig} from '../../config/appConfig';
import {resolveChoices} from '../../services/scoringService';
export function QuestionControl({question:q,answer,onChange,detailed}:{question:AssessmentQuestion;answer?:Answer;onChange:(patch:Partial<Answer>)=>void;detailed:boolean}){
  const [commentOpen,setCommentOpen]=useState(Boolean(answer?.comment));
  useEffect(()=>setCommentOpen(Boolean(answer?.comment)),[q.id]);
  const val=answer?.value;
  const update=(value:AnswerValue)=>onChange({value});
  const choices=resolveChoices(q);
  const special=val==='unknown'||val==='not_applicable';
  return <div className="space-y-5">
    {['maturity','agreement','likelihood','yes_no_partial','single'].includes(q.responseType)&&<div className="grid gap-2.5" role="group" aria-label="Answer options">
      {choices.map((option,index)=><button type="button" key={option} aria-pressed={val===option} onClick={()=>update(option)}
        className={`w-full min-h-[54px] text-left flex gap-4 items-center rounded-xl border px-4 py-3 transition-colors ${val===option?'border-brand-600 bg-[#e7f3ff] dark:bg-[#204563] text-navy-900 dark:text-white ring-1 ring-brand-600':'bg-white dark:bg-[#102237] border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:border-brand-500'}`}>
        <span className={`w-8 h-8 flex items-center justify-center rounded-full text-xs shrink-0 font-bold ${val===option?'bg-brand-600 text-white':'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200'}`}>{val===option?<Check size={17}/>:index+1}</span>
        <span className="font-semibold text-sm sm:text-[15px] flex-1">{option}</span>
      </button>)}</div>}
    {q.responseType==='multi'&&<div className="grid sm:grid-cols-2 gap-2.5" role="group" aria-label="Select all that apply">{choices.map(option=>{
      const checked=Array.isArray(val)&&val.includes(option);
      return <label key={option} className={`flex items-center gap-3 px-4 py-4 rounded-xl border cursor-pointer ${checked?'border-brand-600 bg-brand-50 dark:bg-[#204563]':'border-slate-200 dark:border-slate-600'}`}>
        <input type="checkbox" checked={checked} onChange={()=>{
          const now=Array.isArray(val)?val:[];update(checked?now.filter(x=>x!==option):[...now,option]);
        }} className="w-5 h-5 accent-brand-600"/><span className="font-medium text-sm">{option}</span></label>;
    })}</div>}
    {['number','currency','percentage','date'].includes(q.responseType)&&<div className="max-w-[450px]">
      <label className="field-label" htmlFor={`answer-${q.id}`}>{q.responseType==='date'?'Select a date':q.responseType==='currency'?'Amount in your local currency':q.responseType==='percentage'?'Percentage (0–100)':'Numeric value'}</label>
      <input id={`answer-${q.id}`} className="input" type={q.responseType==='date'?'date':'number'} min={q.responseType==='date'?undefined:0} max={q.responseType==='percentage'?100:undefined}
        step={q.responseType==='percentage'?'0.1':'any'} value={special||val===null||val===undefined?'':String(val)}
        onChange={e=>{const raw=e.target.value;if(raw==='')return update(null);if(q.responseType==='date')return update(raw);const n=Number(raw);if(Number.isFinite(n)&&n>=0&&(q.responseType!=='percentage'||n<=100))update(n);}}/>
      <p className="muted mt-2 text-xs">Optional contextual metric. This answer does not directly increase or decrease the maturity score.</p>
    </div>}
    <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
      <div className="text-sm muted mb-3">Another response applies?</div><div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={val==='unknown'} onClick={()=>update(val==='unknown'?null:'unknown')} className={`px-3 py-2.5 rounded-lg text-sm font-medium border ${val==='unknown'?'bg-brand-50 dark:bg-[#204563] border-brand-600':'border-slate-300 dark:border-slate-600'}`}>Don't Know / Needs Review</button>
        {q.notApplicableAllowed!==false&&<button type="button" aria-pressed={val==='not_applicable'} onClick={()=>update(val==='not_applicable'?null:'not_applicable')} className={`px-3 py-2.5 rounded-lg text-sm font-medium border ${val==='not_applicable'?'bg-brand-50 dark:bg-[#204563] border-brand-600':'border-slate-300 dark:border-slate-600'}`}>Not Applicable</button>}
        {val!==null&&val!==undefined&&val!==''&&<button type="button" className="text-sm underline text-brand-700 dark:text-sky-300 py-2 px-2" onClick={()=>update(null)}>Clear answer</button>}
      </div><p className="muted text-xs mt-2">Unknown and Not Applicable are excluded from numeric maturity scores; they do not count as strong performance.</p>
    </div>
    {appConfig.assessment.allowComments&&q.allowComments&&<div className="pt-3 border-t border-slate-200 dark:border-slate-700">
      <button type="button" className="flex items-center justify-between w-full text-sm font-semibold text-navy-900 dark:text-white" onClick={()=>setCommentOpen(v=>!v)} aria-expanded={commentOpen}>
        <span className="flex items-center gap-2"><MessageSquareText size={18} className="text-brand-600 dark:text-sky-300"/>Add details or comments (optional){answer?.comment&&<span className="tiny-badge">Added</span>}</span><ChevronDown size={18} className={`transition-transform ${commentOpen?'rotate-180':''}`}/></button>
      {commentOpen&&<div className="mt-4"><textarea aria-label="Optional details or comments" className="input min-h-[105px]" rows={3} maxLength={2000} value={answer?.comment||''} onChange={e=>onChange({comment:e.target.value})} placeholder={q.helpText||'Add any helpful context or describe the main challenge...'}/>
        <p className="text-xs muted mt-2">Comments inform recommendations but do not change your numeric score.</p></div>}
    </div>}
    {detailed&&<div className="pt-3 border-t border-slate-200 dark:border-slate-700"><label htmlFor={`evidence-${q.id}`} className="field-label">Supporting evidence available? (optional)</label>
      <select id={`evidence-${q.id}`} className="input" value={answer?.evidence||''} onChange={e=>onChange({evidence:e.target.value as EvidenceLevel})}>
        <option value="">Not specified</option><option value="none">Not available</option><option value="described">Process described</option><option value="documented">Documented evidence exists</option><option value="tested">Evidence has been tested internally</option>
      </select><p className="muted text-xs mt-2">Evidence levels are self-reported; no documents are uploaded or independently verified.</p></div>}
  </div>;
}
