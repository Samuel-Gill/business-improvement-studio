import {useEffect,useState} from 'react';
import {CheckCircle2, ChevronDown, ChevronUp,Settings2} from 'lucide-react';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {listProfiles,listClientScopes,saveClientScope} from '../services/cloudService';
import {useStudioStore} from '../store/useStudioStore';
import type {AssessmentScope} from '../types/assessment';
type Profile={id:string;email:string;display_name:string;role:string;created_at:string};
export function ClientDirectoryPage(){
  const [profiles,setProfiles]=useState<Profile[]>([]),[scopes,setScopes]=useState<AssessmentScope[]>([]),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [editing,setEditing]=useState<string|null>(null),[selected,setSelected]=useState<string[]>([]),[preview,setPreview]=useState(false),[saving,setSaving]=useState(false);
  const domains=useStudioStore(s=>s.domains),bank=useStudioStore(s=>s.bank);
  const available=domains.filter(d=>d.active);
  useEffect(()=>{void Promise.all([listProfiles(),listClientScopes()]).then(([users,assigned])=>{setProfiles(users);setScopes(assigned);}).catch(e=>setError(e instanceof Error?e.message:'Unable to load client configuration'));},[]);
  const open=(id:string)=>{const current=scopes.find(s=>s.owner_id===id);setEditing(editing===id?null:id);setSelected(current?.domain_ids||available.map(d=>d.id));setPreview(false);setMessage('');};
  const save=async()=>{
    if(!editing)return;
    if(!selected.length){setMessage('Please enable at least one assessment area.');return;}
    const withoutQuestions=selected.filter(id=>!bank.some(q=>q.domain===id));
    if(withoutQuestions.length){setMessage(`Cannot assign an area with no active questions: ${withoutQuestions.map(id=>domains.find(d=>d.id===id)?.label||id).join(', ')}`);return;}
    setSaving(true);setError('');setMessage('');
    try{await saveClientScope(editing,selected);setScopes(await listClientScopes());setMessage('Assignment saved. New assessments will use this scope; existing assessments remain unchanged.');setEditing(null);}
    catch(e){setError(e instanceof Error?e.message:'Scope update failed');}finally{setSaving(false);}
  };
  return <div className="space-y-6"><PageHeading eyebrow="ADMIN / CLIENTS" title="Clients & assessment configuration" description="Choose which business areas each client is asked to evaluate."/>
    <InfoBanner>New clients receive all active domains by default. Saved selections apply only to future assessments: existing drafts, submitted answers and released findings are never rewritten. Only administrators can change assignments.</InfoBanner>
    {error&&<InfoBanner tone="warning">{error}</InfoBanner>}{message&&<InfoBanner>{message}</InfoBanner>}
    <section className="space-y-3" aria-label="Client configurations">
      {profiles.filter(p=>p.role==='client').map(profile=>{
        const current=scopes.find(s=>s.owner_id===profile.id);
        const scope=current?.domain_ids||available.map(d=>d.id);
        return <article className="panel p-5" key={profile.id}>
          <div className="flex flex-col sm:flex-row sm:justify-between gap-3 sm:items-center"><div><h2 className="font-bold text-lg">{profile.display_name}</h2><p className="text-sm muted">{profile.email}</p><p className="text-xs muted mt-1">{scope.length} assigned area(s) · Account created {new Date(profile.created_at).toLocaleDateString()}</p></div>
            <button className="btn-secondary" type="button" onClick={()=>open(profile.id)}><Settings2 size={17}/>Assessment configuration{editing===profile.id?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button></div>
          {editing===profile.id&&<div className="mt-5 border-t border-slate-200 dark:border-slate-700 pt-5 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3"><div><h3 className="font-bold">Select assessment areas</h3><p className="muted text-sm">Only the enabled domains appear in this client's new assessments.</p></div><div className="flex gap-2"><button className="btn-secondary" onClick={()=>setSelected(available.map(d=>d.id))}>Select all</button><button className="btn-secondary" onClick={()=>setSelected([])}>Clear selection</button></div></div>
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{available.map(domain=>{
              const count=bank.filter(q=>q.domain===domain.id).length,checked=selected.includes(domain.id);
              return <label key={domain.id} className={`p-4 rounded-xl border-2 cursor-pointer ${checked?'border-brand-500 bg-brand-50 dark:bg-[#1a415c]':'border-slate-200 dark:border-slate-600'}`}><div className="flex items-center gap-2 font-bold"><input type="checkbox" checked={checked} onChange={e=>setSelected(before=>e.target.checked?[...before,domain.id]:before.filter(id=>id!==domain.id))}/>{domain.label}{checked&&<CheckCircle2 className="text-teal-600 ml-auto" size={17}/>}</div><p className="text-sm muted mt-2">{domain.description}</p><p className="text-xs muted mt-2">{count} active questions</p></label>;
            })}</div>
            <div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={()=>setPreview(value=>!value)}>{preview?'Hide preview':'Preview assessment'}</button><button className="btn-primary" disabled={saving||selected.length===0} onClick={()=>void save()}>{saving?'Saving…':'Save configuration'}</button></div>
            {preview&&<div className="soft-panel p-4 text-sm"><h4 className="font-bold">Client assessment preview</h4><p className="muted mb-3">{selected.length} selected area(s)</p>{selected.map(id=><p key={id} className="mt-2">{domains.find(d=>d.id===id)?.label||id} — {bank.filter(q=>q.domain===id&&q.quickAssessment).length} quick / {bank.filter(q=>q.domain===id&&q.detailedAssessment).length} detailed questions</p>)}</div>}
          </div>}
        </article>;
      })}
      {profiles.filter(p=>p.role==='client').length===0&&<div className="panel p-8 text-center muted">No client accounts found.</div>}
    </section>
  </div>;
}
