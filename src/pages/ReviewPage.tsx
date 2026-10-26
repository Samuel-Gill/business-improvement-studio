import {useMemo,useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {CheckCircle2,ArrowLeft,Send,AlertTriangle} from 'lucide-react';
import {isPresentationMode,shouldSendReportEmail} from '../config/appConfig';
import {DOMAIN_LABELS} from '../types/assessment';
import {assessmentDomainDisplayLabel} from '../services/assessmentDomainDisplay';
import {useStudioStore} from '../store/useStudioStore';
import {getMissingRequired,getQuestions,isAnswered} from '../services/assessmentService';
import {emailAssessmentToAdmin} from '../services/emailService';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {TurnstileWidget} from '../components/assessment/TurnstileWidget';
import {backendEnabled} from '../services/supabaseClient';
const pretty=(v:unknown)=>v===undefined||v===null||v===''?'Not answered':v==='unknown'?"Don't Know / Needs Review":v==='not_applicable'?'Not Applicable':Array.isArray(v)?v.join(', '):String(v);
export function ReviewPage(){const {id}=useParams(),navigate=useNavigate();const records=useStudioStore(s=>s.records),upsert=useStudioStore(s=>s.updateRecord),submitAssessment=useStudioStore(s=>s.submitAssessment);
  const record=records.find(r=>r.id===id);
  const [token,setToken]=useState(''),[sending,setSending]=useState(false),[message,setMessage]=useState('');
  const questions=useMemo(()=>record?getQuestions(record):[],[record]);
  if(!record)return <div className="panel p-8">Assessment not found. It may have been deleted from this browser.</div>;
  if(record.stage==='submitted')return <div className="panel p-8"><p className="mb-4">This assessment has already been submitted.</p><button className="btn-primary" onClick={()=>navigate(backendEnabled?'/my-assessments':`/results/${record.id}`)}>{backendEnabled?'View submission status':'View results'}</button></div>;
  const missing=getMissingRequired(record),answered=questions.filter(q=>isAnswered(record.answers,q.id)).length;
  const submit=async()=>{
    if(sending)return;
    if(!window.confirm('Submit this assessment to TSG for consultant review? You will no longer be able to edit the answers.'))return;
    if(missing.length){setMessage(`Please answer ${missing.length} required question(s) before submitting.`);return;}
    setSending(true);setMessage('');
    let submitted:typeof record;
    try{
      submitted=await submitAssessment(record.id);
    }catch(error){
      const code=(error&&typeof error==='object'&&'code' in error&&typeof error.code==='string')?` (${error.code})`:'';
      const detail=error instanceof Error?error.message:'An unknown error occurred';
      setMessage(`${backendEnabled?'Supabase could not finalize this assessment':'Could not save this assessment'}${code}: ${detail}. Your assessment is still a draft. Retry here; if saving failed, keep this page open until your answers are confirmed in Saved assessments.`);
      setSending(false);
      return;
    }
    if(!backendEnabled&&!shouldSendReportEmail){navigate(`/results/${record.id}`,{state:{submissionMessage:isPresentationMode?'Assessment complete. Your results are ready. The record is saved in this browser; no email was sent.':'Assessment saved locally. Automated email is disabled by configuration.'}});return;}
    if(!backendEnabled&&!token){await upsert({...submitted,emailStatus:'failed',emailError:'Email verification is unavailable or incomplete. Retry from results after configuring email.'});
      navigate(`/results/${record.id}`,{state:{submissionMessage:'Assessment saved locally. The report was not emailed; use Retry on the results page.'}});return;}
    await upsert({...submitted,emailStatus:'sending'});
    try{const deliveryId=await emailAssessmentToAdmin(submitted,backendEnabled?'':token);
      await upsert({...submitted,emailStatus:'sent',deliveryId,emailError:undefined});
      navigate(backendEnabled?'/my-assessments':`/results/${record.id}`,{state:{submissionMessage:backendEnabled?'Assessment submitted. Your findings will appear after consultant review.':'Email provider accepted the administrator report with a PDF attachment.'}});
    }catch(err){const reason=err instanceof Error?err.message:'Unable to send report';
      await upsert({...submitted,emailStatus:'failed',emailError:reason});
      navigate(backendEnabled?'/my-assessments':`/results/${record.id}`,{state:{submissionMessage:backendEnabled?'Assessment saved securely. Findings are pending review; email notification delivery needs administrator attention.':'Assessment saved locally. Email was not accepted; you can retry from your results.'}});
    }finally{setSending(false);}
  };
  return <div className="mx-auto w-full min-w-0 max-w-[1040px]"><PageHeading eyebrow="STEP 04 / FINAL REVIEW" title="Review your assessment" description="Check your answers and add any final context. You can return to any question without losing your work."/>
    <div className="panel p-6 mb-6 flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-bold text-lg text-navy-900 dark:text-white">{record.company.organizationName}</h2><p className="muted text-sm mt-1">{record.type==='quick'?'Quick':'Detailed'} Assessment{!isPresentationMode&&` · Question bank ${record.questionBankVersion}`}</p></div>
      <div className="text-right"><div className="text-2xl font-extrabold text-brand-700 dark:text-sky-300">{questions.length?Math.round(answered/questions.length*100):0}%</div><p className="muted text-xs">{answered} / {questions.length} responded</p></div></div>
    {missing.length>0&&<div className="mb-5"><InfoBanner tone="warning">{missing.length} required question(s) still need an answer. Follow the highlighted links below. You can select “Don't Know / Needs Review” if the information is genuinely unavailable.</InfoBanner></div>}
    {[...new Set(questions.map(q=>q.domain))].map(domain=>{
      const dQuestions=questions.filter(q=>q.domain===domain);if(!dQuestions.length)return null;
      return <div key={domain} className="panel mb-4 overflow-hidden"><div className="flex justify-between items-center px-5 py-4 bg-slate-50 dark:bg-[#1b3449] border-b border-slate-200 dark:border-slate-700"><h2 className="font-bold text-navy-900 dark:text-white">{assessmentDomainDisplayLabel(domain,record.domainNames?.[domain]||DOMAIN_LABELS[domain])}</h2><span className="text-xs muted">{dQuestions.filter(q=>isAnswered(record.answers,q.id)).length}/{dQuestions.length}</span></div>
        <div className="divide-y divide-slate-100 dark:divide-slate-700">{dQuestions.map(q=>{
          const i=questions.findIndex(item=>item.id===q.id),isMissing=missing.some(x=>x.id===q.id),ans=record.answers[q.id];
          return <div key={q.id} className="px-5 py-4 flex items-start justify-between gap-4"><div className="min-w-0"><p className="text-sm font-medium text-navy-900 dark:text-white leading-relaxed">{q.question}</p>
            <p className={`text-xs mt-1.5 ${isMissing?'text-rose-700 dark:text-rose-300':'muted'}`}>{pretty(ans?.value)}{isMissing?' · Required':''}</p>{ans?.comment&&<p className="muted text-xs italic mt-1">“{ans.comment}”</p>}</div>
            <button className="text-brand-700 dark:text-sky-300 text-xs font-bold shrink-0 py-1 hover:underline" onClick={()=>navigate(`/assess/questions/${record.id}?n=${i}`)}>Edit</button></div>;
        })}</div></div>;
    })}
    <div className="panel p-6 sm:p-8 mt-7 space-y-5"><div className="flex items-start gap-3"><CheckCircle2 size={24} className="text-teal-600 dark:text-teal-300 shrink-0"/><div><h2 className="font-bold text-lg text-navy-900 dark:text-white">Ready to submit?</h2>
      <p className="muted mt-2 text-sm leading-relaxed">{backendEnabled?'Your answers will be saved to your secure account. TSG will review the assessment before findings and PDF downloads become visible to you. We will email you a receipt and alert TSG for review. Findings will only be available after an administrator approves the report. No reports are attached to emails.':isPresentationMode&&!shouldSendReportEmail?'Your answers will be scored to produce findings, recommendations and a downloadable report. The assessment is saved in this browser, and email delivery is not enabled.':'Your answers will be scored and a professional report will be generated. If email delivery is configured, an administrator PDF is sent to the consulting team. Email acceptance does not guarantee inbox delivery.'}</p></div></div>
      {!backendEnabled&&shouldSendReportEmail&&<TurnstileWidget onToken={setToken}/>}
      {!isPresentationMode&&!backendEnabled&&<InfoBanner>The assessment and email delivery are separate steps. If sending fails, your completed assessment remains in local storage for retry and permitted downloads.</InfoBanner>}
      {message&&<div role="alert" className="text-rose-600 flex items-start gap-2 text-sm"><AlertTriangle size={18}/>{message}</div>}
      <div className="flex flex-wrap justify-between gap-3"><button type="button" className="btn-secondary" disabled={sending} onClick={()=>navigate(`/assess/questions/${record.id}`)}><ArrowLeft size={17}/>Back to questions</button>
        <button type="button" className="btn-primary" disabled={sending||missing.length>0} onClick={()=>void submit()}>{sending?'Saving report and sending notifications…':'Complete assessment'}{!sending&&<Send size={17}/>}</button></div>
    </div>
  </div>;
}
