import {useNavigate} from 'react-router-dom';
import {ArrowUpRight,ArrowRight,Check,ShieldCheck,Wallet,Workflow,UsersRound,MonitorSmartphone,Clock3,LockKeyhole,ChartNoAxesCombined,Sparkles,FileText,BriefcaseBusiness} from 'lucide-react';
import {currentRetentionNotice,isPresentationMode} from '../config/appConfig';
import {useStudioStore} from '../store/useStudioStore';
import {backendEnabled} from '../services/supabaseClient';
import {useAuth} from '../auth/AuthProvider';
import {SavedAssessmentsPanel} from '../components/assessment/SavedAssessmentsPanel';
import {getAssessmentAreaDefinition} from '../data/assessmentAreaDefinitions';
const domains=[
  {id:'legal',name:'Legal & Compliance',icon:ShieldCheck,sub:'Manage obligations and exposure.',color:'text-sky-600 dark:text-sky-300'},
  {id:'finance',name:'Finance & Accounting',icon:Wallet,sub:'Gain confidence in the numbers.',color:'text-teal-600 dark:text-teal-300'},
  {id:'operations',name:'Operations & Process',icon:Workflow,sub:'Find friction in everyday work.',color:'text-indigo-600 dark:text-indigo-300'},
  {id:'hr',name:'People & Organization "HR"',icon:UsersRound,sub:'Build stronger teams and systems.',color:'text-amber-600 dark:text-amber-300'},
  {id:'technology',name:'Technical',icon:MonitorSmartphone,sub:'Improve resilience and readiness.',color:'text-purple-600 dark:text-purple-300'}
];
export function LandingPage(){const {user}=useAuth();const navigate=useNavigate();const seedDemo=useStudioStore(s=>s.seedDemo);
  const records=useStudioStore(s=>s.records);
  const assignedDomains=useStudioStore(s=>s.assignedDomains),catalog=useStudioStore(s=>s.domains);
  const displayedDomains=backendEnabled&&user?.role==='client'?assignedDomains.map(id=>{
    const original=domains.find(d=>d.id===id),entry=catalog.find(d=>d.id===id);
    return original||{id,name:entry?.label||id,sub:entry?.description||'Your consultant-selected business capability.',icon:BriefcaseBusiness,color:'text-sky-600 dark:text-sky-300'};
  }):domains;
  const submitted=records.filter(r=>r.stage==='submitted'&&!r.isDemo);
  const ready=submitted.filter(r=>r.reviewStatus==='ready');
  return <div className="space-y-8">
    <SavedAssessmentsPanel/>
    <section className="relative overflow-hidden rounded-[28px] bg-navy-900 px-7 py-9 sm:px-12 sm:py-14 xl:py-16 text-white grid lg:grid-cols-[1.2fr_.8fr] gap-10 items-center shadow-[0_20px_50px_rgba(15,40,68,.14)]">
      <div className="absolute -right-24 -top-36 rounded-full bg-blue-500/10 w-96 h-96"/>
      <div className="absolute right-28 -bottom-36 rounded-full bg-teal-400/10 w-80 h-80"/>
      <div className="relative z-10"><div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-[#9be2e5] text-xs tracking-wide font-bold mb-7"><Sparkles size={14}/> SMARTER BUSINESS DECISIONS</div>
        <h1 className="text-[33px] sm:text-[44px] xl:text-[53px] leading-[1.13] font-extrabold tracking-tight max-w-[690px]">Understand Your Business.<br/><span className="text-[#80dcdf]">Identify Opportunities.</span><br/>Drive Improvement.</h1>
        <p className="text-slate-200 text-base sm:text-lg leading-relaxed mt-6 max-w-[630px]">Take a practical assessment of your consultant-selected business capabilities to discover strengths, risks and opportunities for improvement.</p>
        <div className="flex flex-col sm:flex-row gap-3 mt-8"><button type="button" className="btn bg-[#69ced1] text-navy-950 hover:bg-[#91e4e4] font-extrabold" onClick={()=>navigate('/assess')}>Start Your Assessment<ArrowRight size={18}/></button>
          {(!backendEnabled||user?.role==='admin')&&<button type="button" onClick={async()=>{await seedDemo();navigate('/results/demo-riverbend-detailed');}} className="btn border border-slate-400 text-white hover:bg-white/10">View example report<ArrowUpRight size={18}/></button>}</div>
        <div className="flex gap-x-6 gap-y-2 flex-wrap mt-8 text-sm text-[#d2e4f1]"><span className="flex items-center gap-2"><Check size={17} className="text-[#88e0df]"/>Full business assessment</span><span className="flex items-center gap-2"><Check size={17} className="text-[#88e0df]"/>Practical next steps</span><span className="flex items-center gap-2"><Check size={17} className="text-[#88e0df]"/>Private assessment drafts</span></div>
      </div>
      <div className="relative z-10 hidden lg:flex justify-center"><div className="rounded-[25px] border border-white/20 bg-white/10 backdrop-blur-xl p-6 w-full max-w-[360px] shadow-2xl rotate-[1deg]">
        <div className="flex items-center justify-between"><div><div className="text-[#aed9e7] text-xs font-semibold">ASSESSMENT SNAPSHOT</div><div className="font-bold mt-1">Your business, at a glance</div></div><span className="p-3 bg-white/10 rounded-xl"><ChartNoAxesCombined size={23}/></span></div>
        <div className="bg-white/10 rounded-xl p-5 mt-6"><div className="text-[#b6d4e3] text-sm">Areas covered</div><div className="flex items-baseline gap-2 mt-2"><span className="text-5xl font-extrabold">{displayedDomains.length}</span><span className="text-[#b4cedc]">business domains</span></div><div className="h-2.5 rounded-full bg-[#38516b] mt-5 overflow-hidden"><div className="bg-[#81dbd8] h-full rounded-full w-full"/></div><div className="text-xs text-[#bbd6e5] mt-2">A consistent view across core business functions</div></div>
        <div className="space-y-4 mt-7">{displayedDomains.map((domain)=><div key={domain.id} className="flex items-center gap-3"><span className="text-xs text-[#cbdce9] w-24 truncate">{domain.name}</span><div className="flex-1 h-2 rounded-full bg-white/10"><div className="bg-[#66becb] h-full rounded-full w-full"/></div><Check size={16} className="text-[#88e0df]" aria-label="Included"/></div>)}</div>
      </div></div>
    </section>
    {backendEnabled&&user?.role==='client'&&<section className="panel p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
      <div><h2 className="section-title">Your assessment workspace</h2><p className="muted mt-2 text-sm">{submitted.length} submitted · {ready.length} ready for review. Track submissions while the TSG team reviews your findings.</p></div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={()=>navigate('/my-assessments')}>View my assessments<ArrowRight size={17}/></button>
      </div>
    </section>}
    <section className="grid md:grid-cols-3 gap-4">{[
      {icon:Clock3,title:'Work at your pace',text:'Review your assigned areas and return to your saved answers whenever you need.'},
      {icon:ChartNoAxesCombined,title:'Understand the patterns',text:'See response-derived domain scores, risks, strengths and opportunities.'},
      {icon:FileText,title:'Findings after review',text:backendEnabled?'Receive your findings and downloadable report after a consultant releases them.':'Get specific recommended actions and a professional assessment report.'}
    ].map(({icon:Icon,title,text})=><div key={title} className="panel p-6"><Icon size={26} className="text-brand-600 dark:text-sky-300 mb-5"/><h2 className="font-bold text-lg text-navy-900 dark:text-white">{title}</h2><p className="muted mt-2 leading-relaxed text-sm">{text}</p></div>)}</section>
    <section><div className="flex items-end justify-between gap-4 mb-5"><div><p className="eyebrow mb-2">AN ASSESSMENT TAILORED TO YOU</p><h2 className="section-title">{backendEnabled&&user?.role==='client'?'Your assigned assessment areas':'Five dimensions of better performance'}</h2></div><span className="hidden sm:block tiny-badge">Built around practical business controls</span></div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">{displayedDomains.map(({id,name,icon:Icon,sub,color})=><div key={id} className="panel p-5"><div className="p-3 inline-flex rounded-xl bg-slate-100 dark:bg-slate-800"><Icon className={color} size={24}/></div><h3 className="font-bold mt-4 text-sm leading-6 text-navy-900 dark:text-white">{name}</h3><p className="text-xs muted leading-5 mt-1">{getAssessmentAreaDefinition(id)?.summary||sub}</p></div>)}</div>
    </section>
    <section className="panel p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5"><div className="flex gap-4"><div className="shrink-0 p-3 rounded-xl bg-brand-50 dark:bg-[#193e5b]"><LockKeyhole className="text-brand-700 dark:text-sky-300"/></div><div><h3 className="font-bold text-navy-900 dark:text-white">Your privacy matters</h3><p className="muted text-sm mt-2 max-w-2xl leading-relaxed">{backendEnabled?'Assessments are stored in your secure account and available to authorized consultants.':currentRetentionNotice} Assessment findings are indicative and require professional review.{!isPresentationMode&&' No account or paid database is required to start.'}</p></div></div><button onClick={()=>navigate('/assess')} className="btn-secondary whitespace-nowrap">Get started<ArrowRight size={17}/></button></section>
  </div>;
}
