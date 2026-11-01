import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowRight,CheckCircle2,ClipboardList} from 'lucide-react';
import {backendEnabled} from '../services/supabaseClient';
import {readClientAssessmentScope,readAssessmentDomains,readCloudBank} from '../services/cloudService';
import {useStudioStore} from '../store/useStudioStore';
import {createBusinessAssessment} from '../services/assessmentService';
import {PageHeading} from '../components/ui/Elements';
import {SavedAssessmentsPanel} from '../components/assessment/SavedAssessmentsPanel';
import {AssessmentAreaExplanation} from '../components/assessment/AssessmentAreaExplanation';
import {getAssessmentAreaDefinition} from '../data/assessmentAreaDefinitions';

export function AssessmentSelectionPage(){
  const navigate=useNavigate();
  const {organizationProfile:profile,assignedDomains,domains,activeUserId,updateRecord}=useStudioStore();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const begin=async()=>{
    if(busy)return;
    if(!backendEnabled){navigate('/assess/company');return;}
    if(!profile){navigate('/organization-profile');return;}
    setBusy(true);setError('');
    try{
      const currentDomains=await readAssessmentDomains();
      const scope=await readClientAssessmentScope(activeUserId||'',currentDomains.filter(d=>d.active).map(d=>d.id));
      const currentBank=await readCloudBank();
      const record=createBusinessAssessment({...profile,consent:true},{},currentBank,scope.domain_ids,Object.fromEntries(currentDomains.map(d=>[d.id,d.label])),scope.question_limits||{},scope.question_ids||{});
      await updateRecord(record);
      navigate(`/assess/questions/${record.id}`);
    }catch(e){setError(e instanceof Error?e.message:'Unable to create assessment.');setBusy(false);}
  };
  return <div className="max-w-5xl space-y-6">
    <SavedAssessmentsPanel/>
    <PageHeading eyebrow="YOUR BUSINESS / YOUR NEXT STEP" title="Business Assessment"
      description="Evaluate your organization's business capabilities across the assessment areas selected by TSG. Your responses will help our consultants identify improvement opportunities and recommend practical next steps."/>
    {error&&<p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
    <section className="panel p-6 sm:p-8 space-y-6">
      <div className="flex gap-4 items-start"><div className="rounded-2xl bg-brand-50 dark:bg-[#1b405c] p-4"><ClipboardList size={28} className="text-brand-600 dark:text-sky-300"/></div>
        <div><h2 className="section-title">Start New Assessment</h2><p className="muted text-sm mt-2">A complete assessment of your assigned areas, with progress saved as you answer.</p></div>
      </div>
      {backendEnabled&&<div><h3 className="field-label">Your assigned assessment areas</h3>
        <p className="muted text-sm mt-1 mb-3">Explore what each area covers before you begin.</p>
        <div className="grid sm:grid-cols-2 gap-3">{assignedDomains.map(id=>{
          const domain=domains.find(d=>d.id===id),label=domain?.label||id;
          return <div key={id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2">
            <h4 className="font-semibold text-navy-900 dark:text-white">{label}</h4>
            <p className="muted text-sm leading-relaxed">{getAssessmentAreaDefinition(id)?.summary||domain?.description||'Assessment area selected by your consultant.'}</p>
            <AssessmentAreaExplanation domainId={id} domainLabel={label}/>
          </div>;
        })}</div>
        <p className="muted text-xs mt-3">Contact TSG to change your scope before beginning.</p></div>}
      <div className="grid sm:grid-cols-3 gap-4 border-t border-slate-200 dark:border-slate-700 pt-5">{['Work at your own pace','Return to saved answers','Review before submitting'].map(text=><p className="flex gap-2 text-sm" key={text}><CheckCircle2 size={18} className="text-teal-600 shrink-0"/>{text}</p>)}</div>
      <button type="button" onClick={()=>void begin()} disabled={busy} className="btn-primary">{busy?'Starting…':'Start Assessment'}<ArrowRight size={18}/></button>
    </section>
  </div>;
}
