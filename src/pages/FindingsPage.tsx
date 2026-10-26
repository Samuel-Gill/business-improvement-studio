import {useAuth} from '../auth/AuthProvider';
import {backendEnabled} from '../services/supabaseClient';
import {mayViewFindings} from '../services/reviewAccess';
import {useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {ArrowRight,Search,CheckCircle2,ClipboardList} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {DOMAIN_LABELS,type Domain} from '../types/assessment';
import {assessmentDomainDisplayLabel} from '../services/assessmentDomainDisplay';
import {analyzeAssessment,scoreQuestion,scoreBand} from '../services/scoringService';
import {getQuestions} from '../services/assessmentService';
import {getRecommendations} from '../services/recommendationService';
import {PageHeading,PriorityBadge,InfoBanner} from '../components/ui/Elements';
const printValue=(v:unknown):string=>v===undefined||v===null?'Unanswered':Array.isArray(v)?v.join(', '):v==='unknown'?"Don't Know":v==='not_applicable'?'Not Applicable':String(v);
export function FindingsPage(){const {user}=useAuth();const {id}=useParams(),navigate=useNavigate(),records=useStudioStore(s=>s.records);
  const record=records.find(r=>r.id===id)||records.find(r=>r.stage==='submitted');const [filter,setFilter]=useState('all'),[search,setSearch]=useState('');
  if(!record)return <div className="panel p-8">No assessment available. <button className="text-brand-700 dark:text-sky-300 underline" onClick={()=>navigate('/admin')}>Open workspace</button> to select an assessment or start a new one.</div>;
  if(!mayViewFindings(record,backendEnabled,user?.role==='admin'))return <div className="panel p-8"><h1 className="text-xl font-bold">Findings pending consultant review</h1><p className="muted mt-3">Your assessment is safely submitted. Findings, analysis and report downloads become available once TSG marks the report ready for review.</p><button className="btn-primary mt-5" onClick={()=>navigate('/my-assessments')}>Back to my assessments</button></div>;
  const score=analyzeAssessment(record),recommendations=getRecommendations(record);
  const findings=getQuestions(record).map(q=>({q,answer:record.answers[q.id],value:scoreQuestion(q,record.answers[q.id]),recommendation:recommendations.find(r=>r.supportingQuestionIds.includes(q.id))}))
    .filter(f=>f.value!==null&&f.value<3.4&&(!search||`${f.q.question} ${f.answer?.comment||''}`.toLowerCase().includes(search.toLowerCase()))&& (filter==='all'||f.q.domain===filter));
  return <div className="space-y-6"><PageHeading eyebrow="DIAGNOSTIC REVIEW" title="Response-linked findings" description={`What the answers for ${record.company.organizationName} reveal, with supporting responses and practical actions. These are not verified findings.`}
    action={<button className="btn-primary" onClick={()=>navigate(`/blueprint/${record.id}`)}>View improvement blueprint<ArrowRight size={18}/></button>}/>
    {record.isDemo&&<InfoBanner tone="warning">Example assessment: findings are based on fictional responses.</InfoBanner>}
    <div className="grid sm:grid-cols-3 gap-4"><div className="panel p-5"><p className="muted text-sm">Response-linked gaps</p><strong className="text-3xl mt-3 block">{recommendations.length}</strong></div>
      <div className="panel p-5"><p className="muted text-sm">Potential high-risk domains</p><strong className="text-3xl mt-3 block">{score.highRisk.length}</strong></div>
      <div className="panel p-5"><p className="muted text-sm">Coverage of questionnaire</p><strong className="text-3xl mt-3 block">{score.completion}%</strong></div></div>
    <div className="panel p-5 sm:p-6"><div className="flex flex-wrap gap-3"><div className="relative min-w-[220px] flex-1"><Search className="absolute top-3.5 left-3 text-slate-400" size={17}/><input className="input pl-10" placeholder="Search finding or client note" aria-label="Search findings" value={search} onChange={e=>setSearch(e.target.value)}/></div>
      <select className="input sm:w-64" aria-label="Filter findings by domain" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All business areas</option>{[...new Set(getRecommendations(record).map(r=>r.domain))].map(d=><option value={d} key={d}>{assessmentDomainDisplayLabel(d,record.domainNames?.[d]||DOMAIN_LABELS[d])}</option>)}</select></div></div>
    <div className="space-y-4">{findings.map(({q,answer,value,recommendation})=><article key={q.id} className="panel p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="tiny-badge">{assessmentDomainDisplayLabel(q.domain,record.domainNames?.[q.domain]||DOMAIN_LABELS[q.domain])} · {q.subcategory}</span><PriorityBadge priority={recommendation?.priority||scoreBand(value).label}/></div>
      <h2 className="font-bold text-lg text-navy-900 dark:text-white mt-4">{q.question}</h2>
      <div className="grid md:grid-cols-2 gap-4 mt-4"><div className="soft-panel p-4"><div className="text-xs font-bold muted uppercase tracking-wide">Client response</div><div className="font-semibold mt-2">{printValue(answer?.value)}</div>
        {answer?.comment&&<p className="text-sm muted mt-2">“{answer.comment}”</p>}<p className="text-xs muted mt-3">Maturity: {value?.toFixed(2)}/5 · Evidence: {answer?.evidence||'not indicated'}</p></div>
        <div className="soft-panel p-4"><div className="text-xs font-bold muted uppercase tracking-wide">Proposed response</div><p className="text-sm mt-2 leading-relaxed">{recommendation?.action}</p>
          <p className="muted text-xs mt-3 italic">{recommendation?.rootCauseHypothesis}</p><p className="text-xs text-brand-700 dark:text-sky-300 mt-3 font-semibold">{recommendation?.timeframe} · {recommendation?.confidence} confidence</p></div></div>
      </article>)}{!findings.length&&<div className="panel p-10 text-center"><CheckCircle2 className="mx-auto text-teal-600" size={29}/><p className="mt-3 font-semibold">No matching low-scoring answered controls.</p><p className="muted mt-1 text-sm">Try a different domain or check assessment coverage.</p></div>}</div>
    <InfoBanner><ClipboardList size={15} className="inline mr-1"/> Root-cause hypotheses should be validated with people, process observation, evidence and qualified domain specialists before reporting conclusions as verified.</InfoBanner>
  </div>;
}
