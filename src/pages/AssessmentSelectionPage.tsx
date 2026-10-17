import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {backendEnabled} from '../services/supabaseClient';
import {readAssignedDomains,readCloudBank} from '../services/cloudService';
import {useStudioStore} from '../store/useStudioStore';
import {createAssessment} from '../services/assessmentService';
import type {AssessmentType} from '../types/assessment';
import {ArrowRight,Clock3,Zap,ClipboardList,CheckCircle2,BarChart3,FileText} from 'lucide-react';
import {appConfig} from '../config/appConfig';
import {PageHeading} from '../components/ui/Elements';
import {SavedAssessmentsPanel} from '../components/assessment/SavedAssessmentsPanel';
const choices=[
  {type:'quick',label:'Quick business assessment',time:'5–8 minutes',questions:'Focused questions',icon:Zap,
    desc:'A practical health check that quickly highlights the most important risks and opportunities.',
    items:['Your assigned business areas','High-level maturity and risk indicators','Concise feedback and next steps','Findings clearly marked preliminary'],featured:true},
  {type:'detailed',label:'Detailed business assessment',time:'20–35 minutes',questions:'In-depth questions',icon:ClipboardList,
    desc:'A fuller view with deeper diagnosis, supporting context and a prioritized implementation roadmap.',
    items:['More detailed practices and control checks','Subcategory breakdowns and evidence prompts','Root-cause hypotheses and prioritization','90-day improvement blueprint'],featured:false}
] as const;
export function AssessmentSelectionPage(){const navigate=useNavigate();
  const profile=useStudioStore(s=>s.organizationProfile),assignedDomains=useStudioStore(s=>s.assignedDomains),domains=useStudioStore(s=>s.domains),activeUserId=useStudioStore(s=>s.activeUserId),updateRecord=useStudioStore(s=>s.updateRecord);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const begin=async(type:AssessmentType)=>{
    if(!backendEnabled){navigate(`/assess/company?type=${type}`);return;}
    if(!profile){navigate('/organization-profile');return;}
    if(busy)return;
    setBusy(true);setError('');
    try{const latest=await readAssignedDomains(activeUserId||'',domains.filter(d=>d.active).map(d=>d.id));
      const currentBank=await readCloudBank();
      const record=createAssessment({...profile,assessmentType:type,consent:true},type,{},currentBank,latest,Object.fromEntries(domains.map(d=>[d.id,d.label])));
      await updateRecord(record);navigate(`/assess/questions/${record.id}`);
    }catch(e){setError(e instanceof Error?e.message:'Unable to create assessment.');setBusy(false);}
  };
  return <div>
  <div className="mb-7 empty:hidden"><SavedAssessmentsPanel/></div>
  <PageHeading eyebrow="STEP 01 / GET STARTED" title="Choose your assessment" description="Select the depth that fits your goals and time. Your consultant controls which business areas are included. Both formats use the same scoring framework."/>
  {backendEnabled&&<div className="panel p-4 mb-5"><p className="text-sm font-semibold mb-2">Your assigned assessment areas</p><div className="flex flex-wrap gap-2">{assignedDomains.map(id=><span className="tiny-badge" key={id}>{domains.find(d=>d.id===id)?.label||id}</span>)}</div><p className="muted text-xs mt-2">Only these areas will be assessed. Contact TSG to change your scope before beginning.</p></div>}
  {error&&<p role="alert" className="text-rose-700 dark:text-rose-300 mb-4">{error}</p>}
  <div className="grid md:grid-cols-2 gap-6 max-w-[1080px]">{choices.filter(c=>c.type==='quick'?appConfig.assessment.enableQuickAssessment:appConfig.assessment.enableDetailedAssessment).map(c=>{
    const Icon=c.icon;return <div key={c.type} className={`panel p-6 sm:p-8 flex flex-col relative ${c.featured?'border-brand-500 dark:border-[#51aae7]':''}`}>
      {c.featured&&<span className="absolute right-5 top-5 rounded-full px-3 py-1 text-xs bg-brand-50 dark:bg-[#204b6b] text-brand-700 dark:text-sky-200 font-bold">Best for a first look</span>}
      <div className="p-4 rounded-2xl bg-[#e8f3fd] dark:bg-[#1b405c] w-fit"><Icon size={30} className="text-brand-600 dark:text-[#7ed2ed]"/></div>
      <h2 className="mt-5 font-extrabold text-2xl text-navy-900 dark:text-white leading-tight">{c.label}</h2>
      <p className="muted text-sm mt-3 leading-relaxed">{c.desc}</p>
      <div className="flex flex-wrap gap-2 mt-5"><span className="tiny-badge"><Clock3 size={13}/>{c.time}</span><span className="tiny-badge"><BarChart3 size={13}/>{c.questions}</span></div>
      <div className="mt-7 border-t border-slate-200 dark:border-slate-700 pt-5 space-y-3 flex-1">{c.items.map(t=><div key={t} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200"><CheckCircle2 size={18} className="text-teal-600 dark:text-teal-300 shrink-0"/>{t}</div>)}</div>
      <button type="button" onClick={()=>void begin(c.type)} disabled={busy} className={`mt-8 ${c.featured?'btn-primary':'btn-secondary'} w-full`}>Choose {c.type==='quick'?'quick':'detailed'}<ArrowRight size={18}/></button>
    </div>})}</div>
  <p className="muted text-sm mt-6 flex gap-2 items-start"><FileText size={17} className="shrink-0 mt-0.5"/>You can upgrade a completed Quick Assessment to Detailed later without repeating compatible questions.</p>
  </div>;
}
