import {useEffect,useMemo,useRef,useState} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {ArrowLeft,ArrowRight,Building2,CheckCircle2,ClipboardCheck,FileText,LockKeyhole,Save,ShieldCheck,Users} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {useStudioStore} from '../store/useStudioStore';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {QuestionControl} from '../components/assessment/QuestionControl';
import {AssessmentAreaExplanation} from '../components/assessment/AssessmentAreaExplanation';
import {isAnswered,isQuestionVisible} from '../services/assessmentService';
import {nextUnansweredCompanySectionIndex,shouldAdvanceCompanySection} from '../services/companySectionNavigation';
import {companySubmissionBlockers} from '../services/companySubmissionReadiness';
import {scoreQuestion,scoreBand} from '../services/scoringService';
import {dispatchCloudNotifications} from '../services/cloudService';
import {finalizeCompanyCycle,hasCompanyAuthorization,listCompanyDirectory,listCompanies,listCompanyCycles,listCompanyMembers,listCompanySections,saveCompanySection,type CompanyCycle,type CompanyMember,type CompanyOrganization,type CompanySection,type CompanyTeamPerson} from '../services/companyTeams';
import type {Answer} from '../types/assessment';

function useCompanyData(orgId:string|undefined){
 const [org,setOrg]=useState<CompanyOrganization|null>(null),[cycles,setCycles]=useState<CompanyCycle[]>([]),
 [sections,setSections]=useState<CompanySection[]>([]),[members,setMembers]=useState<CompanyMember[]>([]),[directory,setDirectory]=useState<CompanyTeamPerson[]>([]),
 [authorized,setAuthorized]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const isCompanyAdmin=useAuth().user?.organization?.role==='company_admin';
 const refresh=async()=>{if(!orgId)return;const [companies,nextCycles,nextSections,nextMembers,authorization,people]=await Promise.all([
  listCompanies(),listCompanyCycles(orgId),listCompanySections(),listCompanyMembers(orgId),hasCompanyAuthorization(orgId),
   isCompanyAdmin?listCompanyDirectory(orgId):Promise.resolve([] as CompanyTeamPerson[])]);
  setOrg(companies.find(o=>o.id===orgId)||null);setCycles(nextCycles);setSections(nextSections);setMembers(nextMembers);setAuthorized(authorization);setDirectory(people);
 };
 useEffect(()=>{let alive=true;void refresh().catch(e=>{if(alive)setError(e instanceof Error?e.message:'Unable to load your company workspace');}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[orgId]);
 return {org,cycles,sections,members,directory,authorized,loading,error,setError,refresh};
}
export function CompanyWorkspacePage(){
 const {user}=useAuth(),navigate=useNavigate(),orgId=user?.organization?.id;
 const isAdmin=user?.organization?.role==='company_admin';
 const {org,cycles,sections,members,directory,authorized,loading,error,setError,refresh}=useCompanyData(orgId);
 const profile=useStudioStore(s=>s.organizationProfile),refreshAssessments=useStudioStore(s=>s.refreshAssessments);
 const [busy,setBusy]=useState<string|null>(null),[success,setSuccess]=useState('');
 const domains=useStudioStore(s=>s.domains);
 const ownSections=sections.filter(s=>s.owner_id===user?.id);
 const visibleCycles=cycles.map(c=>({cycle:c,items:sections.filter(s=>s.cycle_id===c.id)}));
 const finalize=async(c:CompanyCycle)=>{
  if(!window.confirm(`Submit ${c.title} as the company's ONE final assessment to TSG? Team answers will be locked and cannot be changed.`))return;
  setBusy(c.id);setError('');setSuccess('');
  try{const assessmentId=await finalizeCompanyCycle(c.id);await Promise.all([refresh(),refreshAssessments()]);
   let notification='';try{await dispatchCloudNotifications(assessmentId,'submission');}
   catch{notification=' Notification dispatch needs a retry from the TSG Admin Workspace.';}
   setSuccess(`Company assessment submitted. TSG can now review and release the single consolidated report.${notification}`);}
  catch(e){setError(e instanceof Error?e.message:'Company submission failed');}finally{setBusy(null);}
 };
 if(!orgId)return <div className="panel p-8">No company is assigned to this login. Contact your TSG administrator.</div>;
 return <div className="space-y-6">
  <PageHeading eyebrow="COMPANY / TEAM ASSESSMENTS" title={org?.name||'Your company workspace'} description={isAdmin?'Review each department’s submissions, maintain the company profile, and submit one consolidated company assessment.':'Your department assignments belong to a shared company assessment. Submit only your section; the Company Administrator handles final company submission.'}/>
  {loading&&<p role="status" className="muted">Loading company assessment status…</p>}{error&&<InfoBanner tone="warning">{error}</InfoBanner>}{success&&<div role="status"><InfoBanner>{success}</InfoBanner></div>}
  <div className="grid md:grid-cols-3 gap-3">
   <div className="panel p-5"><Building2 className="text-brand-600 mb-2"/><p className="muted text-sm">Your role</p><p className="font-extrabold">{isAdmin?'Company Administrator':'Team Contributor'}</p></div>
   <div className="panel p-5"><Users className="text-brand-600 mb-2"/><p className="muted text-sm">Company members</p><p className="font-extrabold text-xl">{members.length}</p></div>
   <div className="panel p-5"><ClipboardCheck className="text-brand-600 mb-2"/><p className="muted text-sm">Your assigned sections</p><p className="font-extrabold text-xl">{ownSections.length}</p></div>
  </div>
  {isAdmin&&<section className="panel p-5 sm:p-6 space-y-3">
   <h2 className="section-title flex gap-2 items-center"><ShieldCheck className="text-brand-600"/>Company profile and authorization</h2>
   <p className="muted text-sm">Complete and save the Organization Profile, including the authorization checkbox, before the company assessment can be sent to TSG. Only the Company Administrator completes this step; team members do not need to enter the company details.</p>
   <div className="flex flex-wrap gap-3 items-center"><span className="tiny-badge">{profile?'Profile saved':'Profile incomplete'}</span><span className="tiny-badge">{authorized?'Authorization recorded':'Authorization required'}</span>
    <Link className="btn-secondary" to="/organization-profile">{profile?'Review company profile':'Complete company profile'}<ArrowRight size={16}/></Link></div>
  </section>}
  {!isAdmin&&<InfoBanner>Organization details are maintained centrally by your Company Administrator. Your account does not need to repeat the company consent or edit organization tax/contact information.</InfoBanner>}
  <section className="space-y-4"><h2 className="section-title">Assessments</h2>
   {visibleCycles.map(({cycle,items})=>{
    const done=items.filter(s=>s.status==='submitted').length;
    const ready=items.length>0&&done===items.length;
    const blockers=companySubmissionBlockers({totalSections:items.length,submittedSections:done,profileSaved:Boolean(profile),authorized});
    const canSubmit=isAdmin&&cycle.status==='open'&&blockers.length===0;
    return <article className="panel p-5 sm:p-6 space-y-4" key={cycle.id}>
     <div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-extrabold text-lg">{cycle.title}</h3><p className="muted text-sm">{done} / {items.length} department sections submitted</p></div><span className={`tiny-badge ${cycle.status==='submitted'?'text-teal-600':''}`}>{cycle.status==='submitted'?'Sent to TSG':ready?'Waiting for final company submission':'Collecting team responses'}</span></div>
     <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuenow={items.length?Math.round(done/items.length*100):0} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-teal-500 rounded-full" style={{width:`${items.length?done/items.length*100:0}%`}}/></div>
     {isAdmin&&<p className="muted text-xs">As Company Administrator you can review submitted department answers before sending the single company assessment.</p>}
     <div className="grid md:grid-cols-2 gap-3">{items.filter(s=>isAdmin||s.owner_id===user?.id).map(s=>{
      const label=domains.find(d=>d.id===s.domain_id)?.label||s.domain_id;
      const answered=s.question_snapshot.filter(q=>isAnswered(s.answers,q.id)).length;
      const available=s.question_snapshot.length;
      return <div key={s.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
       <div className="flex items-start justify-between gap-3"><p className="font-bold">{label}</p>{s.status==='submitted'?<CheckCircle2 className="text-teal-600 shrink-0" size={20}/>:<LockKeyhole className="text-slate-400 shrink-0" size={18}/>}</div>
       <p className="muted text-sm">{isAdmin?`${directory.find(p=>p.user_id===s.owner_id)?.display_name||'Assigned account'} · `:''}{answered}/{available} answered · {s.status==='submitted'?'Section submitted':'Draft'}</p>
       {s.owner_id===user?.id?<Link className="btn-secondary" to={`/company/section/${s.id}`}>{s.status==='submitted'?'View your submission':'Continue assessment'}<ArrowRight size={16}/></Link>:
        isAdmin?<Link className="btn-secondary" to={`/company/section/${s.id}`}>Review team section<ArrowRight size={16}/></Link>:null}
      </div>;
     })}</div>
     {cycle.status==='submitted'?<div className="flex flex-wrap items-center gap-3"><span className="text-sm text-teal-700 dark:text-teal-300 font-semibold"><CheckCircle2 size={16} className="inline"/> Company assessment submitted</span>
       {isAdmin&&<Link to="/my-assessments" className="btn-secondary"><FileText size={16}/>Check report release</Link>}</div>:isAdmin&&<div className="border-t border-slate-200 dark:border-slate-700 pt-4 space-y-2">
      <button type="button" className="btn-primary" disabled={!canSubmit||busy===cycle.id} aria-describedby={blockers.length?`submission-requirements-${cycle.id}`:undefined} onClick={()=>void finalize(cycle)}><ShieldCheck size={17}/>{busy===cycle.id?'Submitting company assessment…':'Submit company assessment to TSG'}</button>
      {blockers.length>0&&<div role="status" id={`submission-requirements-${cycle.id}`} className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/35 dark:text-amber-100 space-y-2">
       <p className="font-bold">Before you can submit this company assessment:</p>
       <ul className="list-disc pl-5 space-y-1">{blockers.map(reason=><li key={reason}>{reason}</li>)}</ul>
       {(!profile||!authorized)&&<Link to="/organization-profile" className="inline-flex items-center gap-2 underline font-semibold">Complete Organization Profile and authorization<ArrowRight size={15}/></Link>}
      </div>}
     </div>}
    </article>;
   })}
   {!loading&&!cycles.length&&<div className="panel p-8 muted">No company assessment has been assigned yet. TSG will create and configure your first assessment.</div>}
  </section>
 </div>;
}

export function CompanySectionPage(){
 const {user}=useAuth(),{id}=useParams(),navigate=useNavigate(),orgId=user?.organization?.id;
 const {sections,cycles,loading,error,setError,refresh}=useCompanyData(orgId);
 const domains=useStudioStore(s=>s.domains);
 const section=sections.find(s=>s.id===id),cycle=cycles.find(c=>c.id===section?.cycle_id);
 const canEdit=Boolean(section&&section.owner_id===user?.id&&section.status==='draft'&&cycle?.status==='open');
 const [answers,setAnswers]=useState<Record<string,Answer>>({}),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState(''),[index,setIndex]=useState(0);
 const initialized=useRef<string|null>(null),pending=useRef<Promise<void>>(Promise.resolve()),latestAnswers=useRef(answers),autoSaveTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const advanceTimer=useRef<ReturnType<typeof setTimeout>|null>(null),advanceEpoch=useRef(0);
 const cancelAdvance=()=>{advanceEpoch.current+=1;if(advanceTimer.current!==null){clearTimeout(advanceTimer.current);advanceTimer.current=null;}};
 useEffect(()=>()=>{cancelAdvance();},[section?.id]);
 latestAnswers.current=answers;
 useEffect(()=>{if(section&&initialized.current!==section.id){initialized.current=section.id;setAnswers(section.answers||{});setDirty(false);setIndex(0);}},[section?.id]);
 const questions=useMemo(()=>section?.question_snapshot.filter(q=>isQuestionVisible(q,answers))||[],[section?.id,section?.question_snapshot,answers]);
 const question=questions[Math.min(index,Math.max(0,questions.length-1))];
 const answered=questions.filter(q=>isAnswered(answers,q.id)).length;
 const weighted=questions.map(q=>{const score=scoreQuestion(q,answers[q.id]);return score===null?null:{score,weight:q.weight};}).filter((x):x is {score:number;weight:number}=>x!==null);
 const maturity=weighted.length?weighted.reduce((s,x)=>s+x.score*x.weight,0)/weighted.reduce((s,x)=>s+x.weight,0):null;
 const missing=questions.filter(q=>q.required&&!isAnswered(answers,q.id));
 const commit=async(submit:boolean)=>{
  if(!section||!canEdit)return;
  if(autoSaveTimer.current){clearTimeout(autoSaveTimer.current);autoSaveTimer.current=null;}
  setSaving(true);setMessage('');setError('');
  const payload=answers;
  const task=pending.current.catch(()=>{}).then(()=>saveCompanySection(section.id,payload,submit));pending.current=task;
  try{await task;if(latestAnswers.current===payload)setDirty(false);if(submit){await refresh();navigate('/company');}else setMessage('Your changes have been saved securely.');}
  catch(e){setMessage(e instanceof Error?e.message:'Your changes could not be saved. Keep the page open and retry.');}
  finally{setSaving(false);setWorking(false);}
 };
 useEffect(()=>{
  if(!canEdit||!dirty||!section)return;
  const payload=answers,sectionId=section.id;
  const timer=setTimeout(()=>{
    const task=pending.current.catch(()=>{}).then(()=>saveCompanySection(sectionId,payload,false));pending.current=task;
    void task.then(()=>{if(latestAnswers.current===payload)setDirty(false);}).catch(e=>{
      setMessage(`Automatic save failed: ${e instanceof Error?e.message:'Network error'}. Use Save progress to retry.`);
    });
  },900);
  autoSaveTimer.current=timer;
  return()=>{clearTimeout(timer);};
 },[answers,dirty,canEdit,section?.id]);
 const jump=(next:number)=>{cancelAdvance();setIndex(Math.max(0,Math.min(questions.length-1,next)));};
 const update=(patch:Partial<Answer>)=>{
  if(!question||!section||!canEdit)return;
  const questionId=question.id,prior=latestAnswers.current[questionId]||{value:null,updatedAt:''};
  const nextAnswers={...latestAnswers.current,[questionId]:{...prior,...patch,updatedAt:new Date().toISOString()}};
  latestAnswers.current=nextAnswers;
  setAnswers(nextAnswers);
  setDirty(true);
  cancelAdvance();
  if(!shouldAdvanceCompanySection(question.responseType,patch))return;
  const epoch=advanceEpoch.current,sectionId=section.id,snapshot=section.question_snapshot;
  advanceTimer.current=setTimeout(()=>{
   advanceTimer.current=null;
   if(epoch!==advanceEpoch.current||initialized.current!==sectionId)return;
   const nextIndex=nextUnansweredCompanySectionIndex(snapshot,latestAnswers.current,questionId);
   if(nextIndex!==null){cancelAdvance();setIndex(nextIndex);}
  },240);
 };
 if(!orgId)return <div className="panel p-8">Company membership required.</div>;
 if(loading)return <div className="panel p-8" role="status">Loading your department questions…</div>;
 if(!section)return <div className="panel p-8">This section is not assigned to you, or the assessment is unavailable. <Link to="/company" className="underline">Company workspace</Link></div>;
 const domainLabel=domains.find(d=>d.id===section.domain_id)?.label||section.domain_id;
 return <div className="max-w-5xl mx-auto space-y-5 pb-10">
  <button type="button" className="btn-secondary" onClick={()=>{if(dirty&&!window.confirm('You have unsaved answers. Leave without saving?'))return;navigate('/company');}}><ArrowLeft size={16}/>Company workspace</button>
  <PageHeading eyebrow={`COMPANY ASSESSMENT / ${cycle?.title||'TEAM SECTION'}`} title={domainLabel} description={`${canEdit?'Complete and submit your assigned department section.':'Read-only section review.'} Your submission contributes to one consolidated company report, not a separate department PDF.`}/>
  {error&&<InfoBanner tone="warning">{error}</InfoBanner>}{message&&<div role="status"><InfoBanner tone={dirty?'warning':'info'}>{message}</InfoBanner></div>}
  <div className="grid sm:grid-cols-3 gap-3">{[{label:'Questions answered',value:`${answered} / ${questions.length}`},{label:'Maturity so far',value:maturity===null?'Not scored':`${maturity.toFixed(2)} / 5`},{label:'Status',value:section.status==='submitted'?'Submitted':canEdit?'Draft':'Read-only'}].map(card=><div key={card.label} className="panel p-4"><p className="text-xs muted">{card.label}</p><p className="font-extrabold text-lg mt-2">{card.value}</p></div>)}</div>
  {maturity!==null&&<p className="text-sm muted">Current maturity classification: <strong>{scoreBand(maturity).label}</strong>. The company-wide score is calculated after all sections are submitted.</p>}
  <AssessmentAreaExplanation domainId={section.domain_id} domainLabel={domainLabel}/>
  {question&&<section className="panel p-5 sm:p-8 space-y-5">
   <div className="flex flex-wrap justify-between gap-2"><span className="tiny-badge">Question {Math.min(index+1,questions.length)} of {questions.length}</span><span className="text-sm muted">{question.subcategory}{question.required?' · Required':''}</span></div>
   <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-teal-500" style={{width:`${questions.length?answered/questions.length*100:0}%`}}/></div>
   <h2 className="font-extrabold text-xl leading-snug">{question.question}</h2>
   {question.description&&<p className="muted text-sm">{question.description}</p>}
   <div className={!canEdit?'pointer-events-none opacity-85':''}><QuestionControl key={question.id} question={question} answer={answers[question.id]} onChange={update} detailed/></div>
   {canEdit&&['maturity','agreement','likelihood','yes_no_partial','single'].includes(question.responseType)&&<p className="muted text-xs">Selecting a response moves to the next unanswered question automatically. Use Previous or Next to review answers.</p>}
   <div className="flex flex-wrap justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
    <button type="button" className="btn-secondary" disabled={index===0} onClick={()=>jump(index-1)}><ArrowLeft size={16}/>Previous</button>
    <button type="button" className="btn-secondary" disabled={index>=questions.length-1} onClick={()=>jump(index+1)}>Next<ArrowRight size={16}/></button>
   </div>
  </section>}
  {canEdit&&<section className="panel p-5 sm:p-6 space-y-4">
   <div><h3 className="font-bold">Save and submit your section</h3><p className="muted text-sm">Answers automatically save as you work. You can also select Save progress. Submitting this section does not notify TSG or generate a report.</p></div>
   {dirty&&<InfoBanner tone="warning">Saving changes… Before leaving, use Save progress to confirm the latest response has reached Supabase.</InfoBanner>}
   <div className="flex flex-wrap gap-3"><button type="button" className="btn-secondary" disabled={saving||working} onClick={()=>void commit(false)}><Save size={17}/>{saving?'Saving…':'Save progress'}</button>
    <button type="button" className="btn-primary" disabled={saving||working||missing.length>0||!questions.length} onClick={()=>{if(!window.confirm(`Submit ${domainLabel} as your final team section? You cannot edit it afterward.`))return;setWorking(true);void commit(true);}}><CheckCircle2 size={17}/>Submit department section</button></div>
   {missing.length>0&&<p className="text-sm text-amber-700 dark:text-amber-300">{missing.length} required question(s) still need answers before submission.</p>}
  </section>}
  {section.status==='submitted'&&<InfoBanner><LockKeyhole size={16} className="inline mr-1"/>This department submission is locked. The Company Administrator can review it and submit the consolidated company assessment.</InfoBanner>}
 </div>;
}
