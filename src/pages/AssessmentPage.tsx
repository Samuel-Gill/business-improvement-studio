import {backendEnabled} from '../services/supabaseClient';
import {useEffect} from 'react';
import {useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {ChevronLeft,ChevronRight,CheckCircle2,Save,ArrowUpRight} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {getQuestions,isAnswered} from '../services/assessmentService';
import type {Answer} from '../types/assessment';
import {DOMAIN_LABELS,DOMAIN_KEYS} from '../types/assessment';
import {QuestionControl} from '../components/assessment/QuestionControl';
import {InfoBanner} from '../components/ui/Elements';
import {appConfig} from '../config/appConfig';
export function AssessmentPage(){const navigate=useNavigate(),{id}=useParams();const [params,setParams]=useSearchParams();
  const records=useStudioStore(s=>s.records),updateAnswer=useStudioStore(s=>s.updateAnswer),hydrated=useStudioStore(s=>s.hydrated);
  const record=records.find(r=>r.id===id),questions=record?getQuestions(record):[];
  const target=Number(params.get('n')||0);const index=Number.isFinite(target)?Math.max(0,Math.min(questions.length-1,Math.floor(target))):0;
  const question=questions[index];
  useEffect(()=>{if(record?.stage==='submitted')navigate(backendEnabled?'/my-assessments':`/results/${record.id}`,{replace:true});},[record?.stage,record?.id,navigate]);
  useEffect(()=>{if(record&&questions.length&&target>=questions.length)setParams({n:String(questions.length-1)},{replace:true});},[target,record?.id,questions.length,setParams]);
  if(!record)return <div className="panel p-8">{hydrated?'Assessment not found in your account. Return to the assessment selection.':'Loading saved assessment…'}</div>;
  if(!question)return <div className="panel p-8">No questions are available for this assessment. Check the question bank configuration.</div>;
  const overall=Math.round((index+1)/questions.length*100);
  const answered=questions.filter(q=>isAnswered(record.answers,q.id)).length;
  const sectionQuestions=questions.filter(q=>q.domain===question.domain);
  const sectionDone=sectionQuestions.filter(q=>isAnswered(record.answers,q.id)).length;
  const jump=(n:number)=>setParams({n:String(Math.max(0,Math.min(questions.length-1,n)))});
  const save=(patch:Partial<Answer>)=>{
    const previous=record.answers[question.id]||{value:null,updatedAt:''};
    void updateAnswer(record.id,question.id,{...previous,...patch,updatedAt:new Date().toISOString()}).catch(()=>{/* Save warning is shown in the workspace header. */});
  };
  return <div className="mx-auto w-full min-w-0 max-w-[1280px]">
    {record.isDemo&&<div className="mb-4"><InfoBanner tone="warning">Example assessment for {record.company.organizationName}: answers are fictional.</InfoBanner></div>}
    <div className="flex flex-wrap justify-between items-center gap-3 mb-5"><div><p className="eyebrow mb-1">{record.type.toUpperCase()} ASSESSMENT / {record.company.organizationName}</p><h1 className="section-title compact-title">Business capability assessment</h1></div>
      <span className="tiny-badge"><Save size={14}/>{appConfig.assessment.allowSaveDraft?backendEnabled?'Auto-saving to your account':'Auto-saved to this browser':'Draft saving disabled'}</span></div>
    <div className="panel px-5 sm:px-7 py-5 mb-6"><div className="flex justify-between items-center gap-3 text-sm mb-3"><div className="font-semibold">Question {index+1} of {questions.length}</div><span className="muted">{answered} answered · {Math.round(answered/questions.length*100)}% complete</span></div>
      <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden" role="progressbar" aria-label="Assessment position" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100}><div className="bg-brand-600 h-full rounded-full transition-all duration-300" style={{width:`${overall}%`}}/></div>
      <div className="mt-3 text-sm muted">{DOMAIN_LABELS[question.domain]} — {Math.round(sectionDone/sectionQuestions.length*100)}% answered in this area</div></div>
    <div className="grid lg:grid-cols-[230px_minmax(0,1fr)] gap-6">
      <aside className="hidden lg:block panel p-4 self-start"><div className="font-bold text-sm py-2 px-3">Five business areas</div>{DOMAIN_KEYS.map(domain=>{
        const qs=questions.filter(q=>q.domain===domain);if(!qs.length)return null;
        const done=qs.filter(q=>isAnswered(record.answers,q.id)).length;
        const active=question.domain===domain;
        return <button key={domain} onClick={()=>jump(questions.findIndex(q=>q.domain===domain))} className={`text-left w-full rounded-xl py-3 px-3 my-1 ${active?'bg-[#e7f3ff] dark:bg-[#214664] text-brand-700 dark:text-white':'hover:bg-slate-50 dark:hover:bg-slate-700'}`}>
          <div className="text-sm font-semibold">{DOMAIN_LABELS[domain]}</div><div className="mt-1 text-xs muted">{done} of {qs.length} answered</div>
          <div className="h-1.5 mt-2 rounded-full bg-slate-200 dark:bg-slate-600 overflow-hidden"><div className="h-full rounded-full bg-[#37adad]" style={{width:`${done/qs.length*100}%`}}/></div></button>;
      })}</aside>
      <div className="min-w-0"><div className="panel p-6 sm:p-9">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5"><span className="tiny-badge">{question.subcategory}</span>{question.required?<span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Required *</span>:<span className="text-xs muted">Optional response</span>}</div>
        <h2 className="text-xl sm:text-[25px] font-extrabold leading-snug text-navy-900 dark:text-white mb-3">{question.question}</h2>
        {question.description&&<p className="muted text-sm mb-5">{question.description}</p>}
        <div className="h-px bg-slate-200 dark:bg-slate-700 my-6"/>
        <QuestionControl key={question.id} question={question} answer={record.answers[question.id]} onChange={save} detailed={record.type==='detailed'}/>
      </div>
      <div className="mt-5 flex flex-wrap justify-between items-center gap-3">
        <button type="button" className="btn-secondary" onClick={()=>index===0?navigate('/assess'):jump(index-1)}><ChevronLeft size={18}/>Previous</button>
        <div className="flex gap-2 items-center"><span className="text-xs muted hidden sm:inline">{isAnswered(record.answers,question.id)?'Response saved':'Awaiting response'}</span>
          {index===questions.length-1?<button type="button" onClick={()=>navigate(`/assess/review/${record.id}`)} className="btn-primary">Review assessment<CheckCircle2 size={18}/></button>:
            <button type="button" onClick={()=>jump(index+1)} className="btn-primary">Next question<ChevronRight size={18}/></button>}</div>
      </div><button className="text-brand-700 dark:text-sky-300 text-sm font-semibold inline-flex items-center gap-1 mt-5" onClick={()=>navigate(`/assess/review/${record.id}`)}>Review all answers<ArrowUpRight size={14}/></button>
      {record.type==='quick'&&<p className="muted text-xs mt-3">{appConfig.privacy.limitationsNotice}</p>}</div>
    </div>
  </div>;
}
