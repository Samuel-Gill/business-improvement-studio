import {backendEnabled} from '../services/supabaseClient';
import {useEffect,useRef} from 'react';
import {useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {ChevronLeft,ChevronRight,CheckCircle2,Save,ArrowUpRight,Info,ArrowRight,BriefcaseBusiness, CircleDot} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {getQuestions,isAnswered} from '../services/assessmentService';
import type {Answer} from '../types/assessment';
import {DOMAIN_LABELS} from '../types/assessment';
import {assessmentDomainDisplayLabel} from '../services/assessmentDomainDisplay';
import {processContext,provisionalClassification} from '../data/processCatalog';
import {QuestionControl} from '../components/assessment/QuestionControl';
import {AssessmentAreaExplanation} from '../components/assessment/AssessmentAreaExplanation';
import {InfoBanner} from '../components/ui/Elements';
import {appConfig} from '../config/appConfig';

export function AssessmentPage(){
  const navigate=useNavigate(),{id}=useParams();const [params,setParams]=useSearchParams();
  const autoAdvanceTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const advanceEpoch=useRef(0);
  const records=useStudioStore(s=>s.records),updateAnswer=useStudioStore(s=>s.updateAnswer),rememberQuestionPosition=useStudioStore(s=>s.rememberQuestionPosition),hydrated=useStudioStore(s=>s.hydrated);
  const domains=useStudioStore(s=>s.domains),processes=useStudioStore(s=>s.processes),processTypes=useStudioStore(s=>s.processTypes);
  const record=records.find(r=>r.id===id),questions=record?getQuestions(record):[];
  const resumeIndex=record?.lastQuestionId?questions.findIndex(q=>q.id===record.lastQuestionId):-1;
  const target=params.has('n')?Number(params.get('n')):resumeIndex>=0?resumeIndex:Math.max(0,questions.findIndex(q=>!isAnswered(record?.answers||{},q.id)));
  const index=Number.isFinite(target)?Math.max(0,Math.min(questions.length-1,Math.floor(target))):0;
  const question=questions[index];
  useEffect(()=>{if(record?.stage==='submitted')navigate(backendEnabled?'/my-assessments':`/results/${record.id}`,{replace:true});},[record?.stage,record?.id,navigate]);
  useEffect(()=>{if(record&&questions.length&&target>=questions.length)setParams({n:String(questions.length-1)},{replace:true});},[target,record?.id,questions.length,setParams]);
  // Hook must run even while the saved assessment is loading.
  useEffect(()=>()=>{
    advanceEpoch.current+=1;
    if(autoAdvanceTimer.current!==null)clearTimeout(autoAdvanceTimer.current);
  },[record?.id,question?.id]);
  if(!record)return <div className="panel p-8">{hydrated?'Assessment not found in your account. Return to assessment selection.':'Loading saved assessment…'}</div>;
  if(!question)return <div className="panel p-8">There are no questions in this assigned assessment. Contact TSG for a scope update.</div>;
  const answered=questions.filter(q=>isAnswered(record.answers,q.id)).length;
  const completion=Math.round(answered/questions.length*100);
  const allQuestionsAnswered=answered===questions.length;
  const domainIds=[...new Set(questions.map(q=>q.domain))];
  const sectionQuestions=questions.filter(q=>q.domain===question.domain),sectionDone=sectionQuestions.filter(q=>isAnswered(record.answers,q.id)).length;
  const domainLabel=(id:string)=>assessmentDomainDisplayLabel(id,record.domainNames?.[id]||domains.find(d=>d.id===id)?.label||DOMAIN_LABELS[id]);
  const context=processContext(provisionalClassification(question),processTypes,processes);
  const jump=(n:number)=>{
    advanceEpoch.current+=1;
    if(autoAdvanceTimer.current!==null){clearTimeout(autoAdvanceTimer.current);autoAdvanceTimer.current=null;}
    const next=Math.max(0,Math.min(questions.length-1,n));
    void rememberQuestionPosition(record.id,questions[next].id).catch(()=>{/* Workspace displays save warnings. */});
    setParams({n:String(next)}, {replace:true});
  };
  const save=(patch:Partial<Answer>)=>{
    const previous=record.answers[question.id]||{value:null,updatedAt:''};
    const questionId=question.id;
    const isSingleChoice=['maturity','agreement','likelihood','yes_no_partial','single'].includes(question.responseType);
    const shouldAdvance=isSingleChoice&&patch.value!==undefined&&patch.value!==null&&patch.value!=='';
    advanceEpoch.current+=1;
    const epoch=advanceEpoch.current;
    if(autoAdvanceTimer.current!==null){clearTimeout(autoAdvanceTimer.current);autoAdvanceTimer.current=null;}
    void updateAnswer(record.id,questionId,{...previous,...patch,updatedAt:new Date().toISOString()}).then(()=>{
      if(!shouldAdvance||epoch!==advanceEpoch.current)return;
      // Use the latest optimistic/saved answers, not the stale record from this render.
      autoAdvanceTimer.current=setTimeout(()=>{
        if(epoch!==advanceEpoch.current)return;
        const latest=useStudioStore.getState().records.find(r=>r.id===record.id);
        if(!latest||latest.stage!=='draft')return;
        const visible=getQuestions(latest);
        const origin=visible.findIndex(q=>q.id===questionId);
        if(origin<0)return;
        // Search in circular order; switching domain cards must not break navigation.
        for(let offset=1;offset<visible.length;offset++){
          const candidate=(origin+offset)%visible.length;
          if(!isAnswered(latest.answers,visible[candidate].id)){
            jump(candidate);
            return;
          }
        }
        // All visible questions answered: show the existing Submit assessment action.
      },240);
    }).catch(()=>{/* Workspace displays cloud save warnings. */});
  };
  return <div className="mx-auto w-full min-w-0 max-w-[1200px] pb-12">
    {record.isDemo&&<div className="mb-4"><InfoBanner tone="warning">Example assessment for {record.company.organizationName}: answers are fictional.</InfoBanner></div>}
    <div className="flex flex-wrap justify-between items-center gap-3 mb-5"><div><p className="eyebrow mb-1">{record.type.toUpperCase()} / {record.company.organizationName}</p><h1 className="section-title compact-title">Guided business process assessment</h1></div>
      <span className="tiny-badge"><Save size={14}/>{appConfig.assessment.allowSaveDraft?backendEnabled?'Auto-saving to your account':'Auto-saved to this browser':'Draft saving disabled'}</span></div>
    <section aria-label="Live assessment progress" className="panel sticky top-[75px] z-20 p-4 sm:p-5 mb-6 shadow-lg border border-brand-200 dark:border-sky-800/50 backdrop-blur bg-white/95 dark:bg-[#142b41]/95">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div><p className="font-extrabold text-navy-900 dark:text-white">Assessment progress <span className="text-brand-600 dark:text-sky-300">{completion}%</span></p><p className="muted text-xs">{answered} of {questions.length} questions answered · Question {index+1} of {questions.length}</p></div>
        <div className="text-right text-xs sm:text-sm"><strong className="block text-brand-700 dark:text-sky-300">{domainLabel(question.domain)}</strong><span className="muted">{context.type?.name||'Process review'}{context.process?` → ${context.process.name}`:''}</span></div>
      </div>
      <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-label="Questions answered" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-teal-500 motion-safe:transition-[width] motion-safe:duration-300" style={{width:`${completion}%`}}/>
      </div>
      <div className="mt-2 text-xs muted" aria-live="polite">{sectionDone} of {sectionQuestions.length} answered in the current domain</div>
    </section>
    <nav aria-label="Assessment domains" className="mb-6">
      <div className="flex items-stretch gap-2 overflow-x-auto pb-3 snap-x snap-mandatory">
        {domainIds.map((domain,i)=>{
          const qs=questions.filter(q=>q.domain===domain),done=qs.filter(q=>isAnswered(record.answers,q.id)).length,active=domain===question.domain,finished=done===qs.length;
          return <div key={domain} className="flex items-center shrink-0 gap-2 snap-start">
            {i>0&&<ArrowRight aria-hidden="true" size={18} className="text-brand-500 shrink-0"/>}
            <button type="button" onClick={()=>jump(questions.findIndex(q=>q.domain===domain))} aria-current={active?'step':undefined}
              className={`text-left w-[195px] sm:w-[215px] p-4 rounded-2xl border-2 motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${active?'bg-[#e6f5ff] dark:bg-[#1d4966] border-brand-500 shadow-md':'bg-white dark:bg-[#172d41] border-slate-200 dark:border-slate-600 hover:border-brand-300'}`}>
              <div className="flex items-center justify-between"><span className="text-xs font-bold text-brand-700 dark:text-sky-300">AREA {i+1}</span>{finished?<CheckCircle2 size={17} className="text-teal-600"/>:active?<CircleDot size={17} className="text-brand-600"/>:<span className="text-xs muted">Upcoming</span>}</div>
              <div className="font-bold text-sm mt-2 min-h-9 leading-snug">{domainLabel(domain)}</div>
              <div className="text-xs muted mt-2">{done}/{qs.length} · {Math.round(done/qs.length*100)}% complete</div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mt-2 overflow-hidden"><div className="h-full rounded-full bg-teal-500" style={{width:`${done/qs.length*100}%`}}/></div>
            </button>
          </div>;
        })}
      </div>
    </nav>
    <AssessmentAreaExplanation key={question.domain} domainId={question.domain} domainLabel={domainLabel(question.domain)} className="mb-5"/>
    <div className="panel overflow-hidden">
      <div className="bg-slate-50 dark:bg-[#1c3a51] border-b border-slate-200 dark:border-slate-700 px-5 py-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-2 mb-3"><span className="tiny-badge">{domainLabel(question.domain)}</span><span className="tiny-badge">{context.type?.name||'Process type not classified'}</span>{question.domainElementName&&<span className="tiny-badge">{question.domainElementName}</span>}{question.dataObjectName&&<span className="tiny-badge">Data Object: {question.dataObjectName}</span>}{question.transformationElementName&&<span className="tiny-badge">Change: {question.transformationElementName}</span>}{(question.classificationNeedsReview||!question.processCategoryId)&&<span className="text-xs muted">General process context</span>}</div>
        <div className="flex gap-3"><BriefcaseBusiness size={22} className="text-brand-700 dark:text-sky-300 shrink-0 mt-1"/><div className="min-w-0"><h2 className="font-bold text-lg">{context.sub?.name||context.process?.name||question.subcategory}</h2>
          {context.description&&<p className="text-sm leading-relaxed muted mt-2">{context.description}</p>}
          {context.example&&<p className="text-sm mt-2"><strong>Example:</strong> {context.example}</p>}
          {(question.whyItMatters||question.helpText)&&<details className="text-sm mt-3"><summary className="text-brand-700 dark:text-sky-300 cursor-pointer font-semibold">Why this matters</summary><p className="muted mt-2">{question.whyItMatters||question.helpText}</p></details>}
        </div></div>
      </div>
      <div key={question.id} className="px-5 py-6 sm:p-9 tsg-question-enter">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-5"><span className="text-sm muted flex items-center gap-2"><Info size={15}/>Question {index+1} of {questions.length} · {question.subcategory}</span><span className="text-xs font-semibold">{question.required?'Required *':'Optional'}</span></div>
        <h3 className="text-xl sm:text-[25px] font-extrabold leading-snug text-navy-900 dark:text-white mb-3">{question.question}</h3>
        {question.description&&<p className="muted text-sm mb-5">{question.description}</p>}
        <div className="border-t border-slate-200 dark:border-slate-700 my-6"/>
        <QuestionControl key={question.id} question={question} answer={record.answers[question.id]} onChange={save} detailed={record.type==='detailed'}/>
      </div>
    </div>
    <div className="mt-5 flex flex-wrap justify-between items-center gap-3">
      <button type="button" className="btn-secondary" onClick={()=>index===0?navigate('/assess'):jump(index-1)}><ChevronLeft size={18}/>Previous</button>
      <div className="flex gap-3 items-center"><span className="text-xs muted hidden sm:inline">{isAnswered(record.answers,question.id)?'Response saved':'Awaiting response'}</span>
        {(allQuestionsAnswered||index===questions.length-1)?<button type="button" onClick={()=>navigate(`/assess/review/${record.id}`)} className="btn-primary">{allQuestionsAnswered?'Submit assessment':'Review assessment'}<CheckCircle2 size={18}/></button>:
        <button type="button" onClick={()=>jump(index+1)} className="btn-primary">Next question<ChevronRight size={18}/></button>}</div>
    </div>
    <button type="button" className="text-brand-700 dark:text-sky-300 text-sm font-semibold inline-flex items-center gap-1 mt-5" onClick={()=>navigate(`/assess/review/${record.id}`)}>Review all answers<ArrowUpRight size={14}/></button>
    {record.type==='quick'&&<p className="muted text-xs mt-3">{appConfig.privacy.limitationsNotice}</p>}
  </div>;
}
