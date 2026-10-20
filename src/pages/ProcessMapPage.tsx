import {useAuth} from '../auth/AuthProvider';
import {backendEnabled} from '../services/supabaseClient';
import {mayViewFindings} from '../services/reviewAccess';
import {useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {ShoppingCart,PackageSearch,Truck,ReceiptText,Wallet,ArrowRight,MoveRight,Workflow} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {getRecommendations} from '../services/recommendationService';
import {DOMAIN_LABELS,type Domain} from '../types/assessment';
import {PageHeading,PriorityBadge,InfoBanner} from '../components/ui/Elements';
const stages:[string,string,Domain[],typeof ShoppingCart][]=[
  ['Customer Order','Capture the request, verify details and confirm demand.',['operations','technology'],ShoppingCart],
  ['Processing','Assign ownership, make decisions and coordinate workflows.',['operations','hr'],PackageSearch],
  ['Fulfillment','Deliver products or services and manage quality.',['operations','technology'],Truck],
  ['Invoice','Issue an accurate invoice with documented controls.',['finance','technology'],ReceiptText],
  ['Payment','Follow up on collections and reconcile cash.',['finance'],Wallet]
];
export function ProcessMapPage(){const {user}=useAuth();const {id}=useParams(),navigate=useNavigate(),records=useStudioStore(s=>s.records);
  const record=records.find(r=>r.id===id)||records.find(r=>r.stage==='submitted'),[stage,setStage]=useState(0);
  if(!record)return <div className="panel p-8">Load a completed assessment to explore a process map. <button className="underline text-brand-700 dark:text-sky-300" onClick={()=>navigate('/admin')}>Open workspace</button></div>;
  if(!mayViewFindings(record,backendEnabled,user?.role==='admin'))return <div className="panel p-8"><h1 className="text-xl font-bold">Findings pending TSG consultant review</h1><p className="muted mt-3">Your assessment is safely submitted. Findings, analysis and report downloads become available once TSG marks the report ready for review.</p><button className="btn-primary mt-5" onClick={()=>navigate('/my-assessments')}>Back to my assessments</button></div>;
  const recs=getRecommendations(record);const [name,description,domains]=stages[stage];const related=recs.filter(r=>domains.includes(r.domain));
  return <div className="space-y-6"><PageHeading eyebrow="OPERATIONS INTELLIGENCE" title="Process map" description="Explore a typical order-to-cash workflow and see which assessment findings could affect each stage. This is an illustrative process, not a verified map of the organization."/>
    {record.isDemo&&<InfoBanner tone="warning">Illustrative workflow for the fictional Riverbend Supply Co. Map stages are generic, but findings are linked to actual sample answers.</InfoBanner>}
    <div className="panel p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-lg">Order-to-cash process</h2><span className="tiny-badge">{record.company.organizationName}</span></div>
      <p className="muted text-sm mt-2 mb-7">Select a stage to review its linked improvement considerations.</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">{stages.map(([n,,ds,Icon],i)=>{
        const matched=recs.filter(r=>ds.includes(r.domain));const active=stage===i;
        return <div key={n} className="relative"><button type="button" aria-pressed={active} onClick={()=>setStage(i)} className={`w-full min-h-44 rounded-xl border p-4 text-left transition-colors ${active?'bg-[#e6f4ff] dark:bg-[#204766] border-brand-600 ring-1 ring-brand-600':'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-[#192d41] hover:border-brand-500'}`}>
          <span className="inline-flex p-3 rounded-xl bg-white dark:bg-slate-700 text-brand-600 dark:text-sky-300"><Icon size={24}/></span><span className="block text-sm font-bold mt-4">{n}</span>
          <span className="block text-xs muted mt-2">{matched.length} linked opportunities</span>
        </button>{i<stages.length-1&&<MoveRight size={18} className="hidden lg:block text-brand-600 absolute right-[-13px] top-1/2 z-10"/>}</div>;
      })}</div>
    </div>
    <div className="grid lg:grid-cols-[.75fr_1.25fr] gap-4"><div className="panel p-6"><span className="eyebrow">SELECTED STAGE {stage+1}/5</span><h2 className="text-2xl font-extrabold mt-3">{name}</h2>
      <p className="muted leading-relaxed text-sm mt-4">{description}</p><h3 className="font-bold mt-7 mb-2">Connected capabilities</h3>{domains.map(d=><div className="tiny-badge mr-2 mt-2" key={d}>{record.domainNames?.[d]||DOMAIN_LABELS[d]||d}</div>)}
      <div className="mt-7"><button className="btn-secondary" onClick={()=>navigate(`/blueprint/${record.id}`)}>Open blueprint<ArrowRight size={16}/></button></div></div>
      <div className="panel p-6"><h2 className="font-bold text-lg flex gap-2 items-center"><Workflow size={21} className="text-brand-600 dark:text-sky-300"/>Linked assessment findings</h2>
        <p className="muted text-xs my-3">Linkage is heuristic by business domain; confirm operational relevance with process owners.</p>
        {related.length?<div className="space-y-3">{related.slice(0,7).map(r=><div className="soft-panel p-4" key={r.id}><div className="flex gap-2 mb-3"><span className="tiny-badge">{record.domainNames?.[r.domain]||DOMAIN_LABELS[r.domain]||r.domain}</span><PriorityBadge priority={r.priority}/></div>
          <p className="font-semibold text-sm">{r.action}</p><p className="muted text-xs mt-2">Evidence: {r.evidence}</p></div>)}{related.length>7&&<p className="muted text-xs">+{related.length-7} additional opportunities in the full blueprint.</p>}</div>:
          <p className="muted mt-5">No low-scoring controls matched to this generic stage.</p>}</div></div>
  </div>;
}
