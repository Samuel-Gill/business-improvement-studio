import {useEffect,useMemo,useState,type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {CheckCircle2,Eye,EyeOff,Filter,KeyRound,Plus,Search,Settings2,ShieldCheck,UserRoundCheck,UserRoundX,Users} from 'lucide-react';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {AssessmentAreaExplanation} from '../components/assessment/AssessmentAreaExplanation';
import {getAssessmentAreaDefinition} from '../data/assessmentAreaDefinitions';
import {changeCloudClientStatus,createCloudClient,listProfiles,listClientScopes,saveClientScope,type ClientProfile} from '../services/cloudService';
import {useStudioStore} from '../store/useStudioStore';
import type {AssessmentScope} from '../types/assessment';
import {isValidClientUsername,normalizeClientUsername} from '../services/usernameLogin';
import {configuredQuestionCount,selectScopedQuestions} from '../services/assessmentQuestionLimits';
import {QuestionSelectionPicker} from '../components/assessment/QuestionSelectionPicker';
import {ResetClientPasswordPanel} from '../components/admin/ResetClientPasswordPanel';
import {listCompanies,listCompanyMembers,type CompanyOrganization,type CompanyMember} from '../services/companyTeams';
import {COMPANY_ADMIN_EXISTS_MESSAGE,companyAdminAlreadyAssigned} from '../services/companyAdminGuidance';

export function ClientDirectoryPage(){
  const [profiles,setProfiles]=useState<ClientProfile[]>([]),[scopes,setScopes]=useState<AssessmentScope[]>([]);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[loading,setLoading]=useState(true);
  const [editing,setEditing]=useState<string|null>(null),[selected,setSelected]=useState<string[]>([]),[questionLimits,setQuestionLimits]=useState<Record<string,number>>({}),[questionIds,setQuestionIds]=useState<Record<string,string[]>>({}),[preview,setPreview]=useState(false),[saving,setSaving]=useState(false);
  const [organizations,setOrganizations]=useState<CompanyOrganization[]>([]),[organizationId,setOrganizationId]=useState(''),[organizationRole,setOrganizationRole]=useState<'company_admin'|'contributor'>('contributor'),[organizationMembers,setOrganizationMembers]=useState<CompanyMember[]>([]);
  const [creating,setCreating]=useState(false),[showPassword,setShowPassword]=useState(false);
  const [firstName,setFirstName]=useState(''),[lastName,setLastName]=useState(''),[clientUsername,setClientUsername]=useState(''),[password,setPassword]=useState('');
  const [search,setSearch]=useState(''),[statusFilter,setStatusFilter]=useState('all'),[industryFilter,setIndustryFilter]=useState('all'),[domainFilter,setDomainFilter]=useState('all');
  const [statusWorking,setStatusWorking]=useState<string|null>(null);
  const [resettingPasswordFor,setResettingPasswordFor]=useState<string|null>(null);
  const domains=useStudioStore(s=>s.domains),bank=useStudioStore(s=>s.bank);
  const available=domains.filter(d=>d.active);
  const hasCompanyAdministrator=companyAdminAlreadyAssigned(organizationId,organizationRole,organizationMembers);
  const refresh=async()=>{
    const [users,assigned,orgs,members]=await Promise.all([listProfiles(),listClientScopes(),listCompanies(),listCompanyMembers()]);
    setProfiles(users);setScopes(assigned);setOrganizations(orgs);setOrganizationMembers(members);
  };
  useEffect(()=>{let alive=true;void Promise.all([listProfiles(),listClientScopes(),listCompanies(),listCompanyMembers()]).then(([users,assigned,orgs,members])=>{
    if(alive){setProfiles(users);setScopes(assigned);setOrganizations(orgs);setOrganizationMembers(members);}
  }).catch(e=>{if(alive)setError(e instanceof Error?e.message:'Unable to load client accounts');})
    .finally(()=>{if(alive)setLoading(false);});return ()=>{alive=false;};},[]);
  const clients=profiles.filter(p=>p.role==='client');
  const industries=useMemo(()=>[...new Set(clients.map(p=>p.industry.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b)),[profiles]);
  const filtered=clients.filter(p=>{
    const query=search.trim().toLowerCase();
    const scope=scopes.find(s=>s.owner_id===p.id)?.domain_ids||available.map(d=>d.id);
    return (!query||[p.display_name,p.username||'',p.email,p.organizationName,p.industry].some(text=>text.toLowerCase().includes(query)))
      &&(statusFilter==='all'||(statusFilter==='active')===p.is_active)
      &&(industryFilter==='all'||industryFilter===p.industry)
      &&(domainFilter==='all'||scope.includes(domainFilter));
  });
  const open=(id:string)=>{const current=scopes.find(s=>s.owner_id===id);setEditing(editing===id?null:id);setSelected(current?.domain_ids||available.map(d=>d.id));setQuestionLimits(current?.question_limits||{});setQuestionIds(current?.question_ids||{});setPreview(false);setMessage('');setError('');};
  const save=async()=>{
    if(!editing)return;
    if(!selected.length){setError('Please enable at least one assessment area.');return;}
    const withoutQuestions=selected.filter(id=>!bank.some(q=>q.domain===id&&q.detailedAssessment));
    if(withoutQuestions.length){setError(`Cannot assign an area with no active questions: ${withoutQuestions.map(id=>domains.find(d=>d.id===id)?.label||id).join(', ')}`);return;}
    const limits=Object.fromEntries(Object.entries(questionLimits).filter(([id])=>selected.includes(id)));
    const invalid=Object.entries(limits).find(([id,amount])=>{
      const availableCount=bank.filter(q=>q.domain===id&&q.detailedAssessment).length;
      return !Number.isSafeInteger(amount)||amount<1||amount>availableCount;
    });
    if(invalid){setError(`Choose a whole number between 1 and the active question count for ${domains.find(d=>d.id===invalid[0])?.label||invalid[0]}.`);return;}
    const explicit=Object.fromEntries(Object.entries(questionIds).filter(([id])=>selected.includes(id)));
    try{
      // Same validation used when creating the frozen client snapshot; reject
      // missing IDs, stale questions, mismatched counts and conditional orphans.
      selectScopedQuestions(bank,selected,limits,explicit);
    }catch(e){setError(e instanceof Error?e.message:'Invalid question selection');return;}
    setSaving(true);setError('');setMessage('');
    try{await saveClientScope(editing,selected,limits,explicit);setScopes(await listClientScopes());setMessage('Assessment configuration saved. It applies to new assessments, not submitted records.');setEditing(null);}
    catch(e){setError(e instanceof Error?e.message:'Scope update failed');}finally{setSaving(false);}
  };
  const create=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError('');setMessage('');
    if(hasCompanyAdministrator){setError(COMPANY_ADMIN_EXISTS_MESSAGE);return;}
    if(password.length<12){setError('Choose a temporary password with at least 12 characters.');return;}
    if(!isValidClientUsername(clientUsername)){setError('Username must be 3–32 characters, start with a letter, and contain only letters, numbers, _ or -.');return;}
    setSaving(true);
    try{
      await createCloudClient({firstName:firstName.trim(),lastName:lastName.trim(),username:normalizeClientUsername(clientUsername),password,
        ...(organizationId?{organizationId,organizationRole}:{})});
      setFirstName('');setLastName('');setClientUsername('');setPassword('');setOrganizationId('');setOrganizationRole('contributor');setCreating(false);setShowPassword(false);
      await refresh();
      setMessage(organizationId?'Company account created and linked. Share the username and password securely. Company Administrators complete the profile and authorization; contributors see their assigned sections.':'Client account created. Share the username and temporary password privately. The client will enter their contact email in Organization Profile to receive notifications.');
    }catch(e){setError(e instanceof Error?e.message:'Client creation failed');}
    finally{setSaving(false);}
  };
  const toggleStatus=async(profile:ClientProfile)=>{
    const makeActive=!profile.is_active;
    if(!window.confirm(makeActive
      ?`Reactivate ${profile.display_name}? They will be able to sign in and access any reports previously released to them.`
      :`Deactivate ${profile.display_name}? Sign-in, assessments and report downloads will be blocked. Existing submissions will be preserved.`))return;
    setStatusWorking(profile.id);setError('');setMessage('');
    try{await changeCloudClientStatus(profile.id,makeActive);await refresh();
      setMessage(makeActive?'Client reactivated; previously released findings are accessible again.':'Client deactivated; new access to assessments and downloads is blocked.');
    }catch(e){setError(e instanceof Error?e.message:'Could not update client status. Refresh the list before retrying.');}
    finally{setStatusWorking(null);}
  };
  return <div className="space-y-6">
    <PageHeading eyebrow="ADMIN / CLIENT MANAGEMENT" title="Clients & assessment configuration" description="Create client accounts, manage access, find organizations and assign business assessment areas."
      action={<button type="button" className="btn-primary" onClick={()=>{setCreating(v=>!v);setError('');setMessage('');}}><Plus size={18}/>{creating?'Close form':'Add client'}</button>}/>
    <InfoBanner>Choose an organization and role for new company accounts. Standalone clients retain the existing assessment configuration. Organization details are entered by the Company Administrator at first login. Deactivation preserves historical submissions but blocks client access to assessments and downloads.</InfoBanner>
    {error&&<div role="alert"><InfoBanner tone="warning">{error}</InfoBanner></div>}
    {message&&<div role="status"><InfoBanner>{message}</InfoBanner></div>}
    {creating&&<section className="panel p-5 sm:p-7 space-y-5" aria-label="Create client account">
      <div className="flex gap-3 items-start"><div className="p-3 rounded-xl bg-brand-50 dark:bg-[#1b405a]"><Users size={21} className="text-brand-700 dark:text-sky-300"/></div>
        <div><h2 className="section-title">Create a client account</h2><p className="muted text-sm mt-1">The account is created securely in Supabase Authentication. The client signs in with a username and password. Supabase Authentication securely manages the password; contact emails are collected in Organization Profile.</p></div></div>
      <form className="grid md:grid-cols-2 gap-4" onSubmit={e=>void create(e)}>
        <div><label htmlFor="new-client-first-name" className="text-sm font-semibold block mb-2">First name</label><input id="new-client-first-name" className="input" autoComplete="given-name" required minLength={1} maxLength={70} placeholder="First name" value={firstName} onChange={e=>setFirstName(e.target.value)}/></div>
        <div><label htmlFor="new-client-last-name" className="text-sm font-semibold block mb-2">Last name</label><input id="new-client-last-name" className="input" autoComplete="family-name" required minLength={1} maxLength={70} placeholder="Last name" value={lastName} onChange={e=>setLastName(e.target.value)}/></div>
        <div><label htmlFor="new-client-organization" className="text-sm font-semibold block mb-2">Organization membership (optional)</label><select id="new-client-organization" className="input" value={organizationId} onChange={e=>setOrganizationId(e.target.value)}><option value="">Standalone legacy client account</option>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select><p className="muted text-xs mt-2">Add companies in Admin → Company teams first.</p></div>
        <div><label htmlFor="new-client-org-role" className="text-sm font-semibold block mb-2">Company account role</label><select id="new-client-org-role" className="input" value={organizationRole} disabled={!organizationId} onChange={e=>setOrganizationRole(e.target.value as typeof organizationRole)}><option value="company_admin">Company Administrator</option><option value="contributor">Team Contributor</option></select></div>
        {hasCompanyAdministrator&&<div className="md:col-span-2" role="alert"><InfoBanner tone="warning">{COMPANY_ADMIN_EXISTS_MESSAGE}</InfoBanner></div>}
        <div className="md:col-span-2"><label htmlFor="new-client-username" className="text-sm font-semibold block mb-2">Unique login username</label><input id="new-client-username" className="input" autoComplete="off" required minLength={3} maxLength={32} autoCapitalize="characters" spellCheck={false} placeholder="E.g. TSG01" value={clientUsername} onChange={e=>setClientUsername(e.target.value.toUpperCase())}/><p className="muted text-xs mt-2">Choose a unique username: 3–32 characters, beginning with a letter. Letters, numbers, hyphens and underscores only. Duplicate usernames are rejected by Supabase.</p></div>
        <div className="md:col-span-2"><label htmlFor="new-client-password" className="text-sm font-semibold block mb-2">Temporary password (12+ characters)</label>
          <div className="flex gap-2"><input id="new-client-password" className="input flex-1" type={showPassword?'text':'password'} autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Use a unique strong password"/>
            <button type="button" className="btn-secondary" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
          <p className="muted text-xs mt-2">Share the password via a secure channel; do not send it in ordinary email. It is not recoverable from this form.</p></div>
        <div className="md:col-span-2 flex flex-wrap gap-3 items-center"><button className="btn-primary" type="submit" disabled={saving||hasCompanyAdministrator||password.length<12||!isValidClientUsername(clientUsername)||!firstName.trim()||!lastName.trim()}><KeyRound size={17}/>{saving?'Creating account…':'Create client account'}</button><button className="btn-secondary" type="button" onClick={()=>setCreating(false)} disabled={saving}>Cancel</button></div>
      </form>
    </section>}
    <section className="grid grid-cols-2 md:grid-cols-3 gap-3" aria-label="Client account totals">
      {[{label:'Total clients',value:clients.length,icon:Users},{label:'Active',value:clients.filter(p=>p.is_active).length,icon:UserRoundCheck},{label:'Inactive',value:clients.filter(p=>!p.is_active).length,icon:UserRoundX}].map(({label,value,icon:Icon})=><div key={label} className="panel p-4"><div className="flex items-center gap-2 muted text-sm"><Icon size={17}/>{label}</div><div className="text-2xl font-extrabold mt-3">{value}</div></div>)}
    </section>
    <section className="panel p-4 sm:p-5 space-y-3" aria-label="Search and filter clients">
      <div className="flex gap-2 items-center font-semibold text-sm"><Filter size={17}/>Find clients <span className="muted font-normal">({filtered.length} results)</span></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="relative"><Search size={17} className="absolute left-3 top-3.5 text-slate-400"/><input className="input pl-10" aria-label="Search clients" placeholder="Name, username, company, or contact email" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select className="input" aria-label="Filter industry" value={industryFilter} onChange={e=>setIndustryFilter(e.target.value)}><option value="all">All industries</option>{industries.map(industry=><option key={industry} value={industry}>{industry}</option>)}</select>
        <select className="input" aria-label="Filter client status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All account statuses</option><option value="active">Active clients</option><option value="inactive">Inactive clients</option></select>
        <select className="input" aria-label="Filter assigned assessment area" value={domainFilter} onChange={e=>setDomainFilter(e.target.value)}><option value="all">All assessment areas</option>{available.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select>
      </div>
    </section>
    <section className="space-y-3" aria-label="Client accounts">
      {filtered.map(profile=>{
        const membership=organizationMembers.find(m=>m.user_id===profile.id);
        const current=scopes.find(s=>s.owner_id===profile.id);
        const scope=current?.domain_ids||available.map(d=>d.id);
        return <article className="panel p-5 space-y-4" key={profile.id}>
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div className="min-w-0 flex-1 space-y-1"><div className="flex flex-wrap gap-2 items-center"><h2 className="font-bold text-lg">{profile.organizationName||profile.display_name}</h2><span className={`tiny-badge ${profile.is_active?'':'opacity-70'}`}>{profile.is_active?'Active':'Inactive'}</span></div>
              {profile.organizationName&&<p className="text-sm muted">Contact: {profile.display_name}</p>}
              {profile.username&&<p className="text-sm font-semibold">Username: {profile.username}</p>}
              <p className="text-sm muted break-all">{profile.email?`Contact email: ${profile.email}`:'Contact email: awaiting organization profile'}</p>
              <p className="text-xs muted">{membership?`${organizations.find(o=>o.id===membership.organization_id)?.name||'Company'} · ${membership.member_role==='company_admin'?'Company Administrator':'Team Contributor'}`:`${profile.industry||'Industry not provided'} · ${scope.length} assigned area(s)`} · Created {new Date(profile.created_at).toLocaleDateString()}</p>
            </div>
            <div className="client-card-actions self-end sm:self-center" role="group" aria-label={`Actions for ${profile.display_name}`}>
              <button
                className={`client-card-action ${profile.is_active?'text-rose-600 dark:text-rose-300':'text-emerald-600 dark:text-emerald-300'}`}
                type="button"
                data-tooltip={statusWorking===profile.id?'Updating account…':profile.is_active?'Deactivate account':'Reactivate account'}
                aria-label={`${profile.is_active?'Deactivate':'Reactivate'} ${profile.display_name}`}
                disabled={!!statusWorking}
                onClick={()=>void toggleStatus(profile)}
              >
                {statusWorking===profile.id?<span className="client-action-spinner" aria-hidden="true"/>:profile.is_active?<UserRoundX size={20} aria-hidden="true"/>:<UserRoundCheck size={20} aria-hidden="true"/>}
              </button>
              <button
                className="client-card-action text-slate-600 dark:text-slate-200"
                type="button"
                data-tooltip="Reset password"
                aria-label={`Reset password for ${profile.display_name}`}
                aria-expanded={resettingPasswordFor===profile.id}
                onClick={()=>{setResettingPasswordFor(current=>current===profile.id?null:profile.id);setError('');setMessage('');}}
              >
                <KeyRound size={20} aria-hidden="true"/>
              </button>
              {membership?
                <Link
                  className="client-card-action text-brand-700 dark:text-sky-300"
                  to="/admin/organizations"
                  data-tooltip="Configure company assessment"
                  aria-label={`Configure company assessment for ${profile.display_name}`}
                ><Settings2 size={20} aria-hidden="true"/></Link>
                :<button
                  className="client-card-action text-brand-700 dark:text-sky-300"
                  type="button"
                  data-tooltip="Configure assessments"
                  aria-label={`Configure assessments for ${profile.display_name}`}
                  aria-expanded={editing===profile.id}
                  onClick={()=>open(profile.id)}
                ><Settings2 size={20} aria-hidden="true"/></button>}
            </div>
          </div>
          {resettingPasswordFor===profile.id&&<ResetClientPasswordPanel key={profile.id} profile={profile} onClose={()=>setResettingPasswordFor(null)}/>}
          {!membership&&editing===profile.id&&<div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3"><div><h3 className="font-bold">Select assessment areas</h3><p className="muted text-sm">Choose the assessment areas, set a question count, and optionally select the exact questions. Automatic selection remains the default.</p></div><div className="flex gap-2"><button className="btn-secondary" onClick={()=>setSelected(available.map(d=>d.id))}>Select all</button><button className="btn-secondary" onClick={()=>setSelected([])}>Clear selection</button></div></div>
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{available.map(domain=>{
              const count=bank.filter(q=>q.domain===domain.id&&q.detailedAssessment).length,checked=selected.includes(domain.id);
              return <div key={domain.id} className={`p-4 rounded-xl border-2 ${checked?'border-brand-500 bg-brand-50 dark:bg-[#1a415c]':'border-slate-200 dark:border-slate-600'}`}>
                <label className="flex items-center gap-2 font-bold cursor-pointer"><input type="checkbox" checked={checked} onChange={e=>setSelected(before=>e.target.checked?[...before,domain.id]:before.filter(id=>id!==domain.id))}/>{domain.label}{checked&&<CheckCircle2 className="text-teal-600 ml-auto" size={17}/>}</label>
                <p className="text-sm muted mt-2">{getAssessmentAreaDefinition(domain.id)?.summary||domain.description}</p>
                <p className="text-xs muted mt-2 mb-3">{count} active questions</p>
                <AssessmentAreaExplanation domainId={domain.id} domainLabel={domain.label}/>
                {checked&&<div className="mt-4 rounded-lg border border-slate-200/80 dark:border-slate-600 bg-white/80 dark:bg-slate-900/30 px-3 py-3">
                  <label htmlFor={`question-count-${profile.id}-${domain.id}`} className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">Questions for this assessment area</label>
                  <div className="flex items-center gap-2">
                    <input id={`question-count-${profile.id}-${domain.id}`} type="number" min={1} max={count} step={1}
                      disabled={!count} value={questionLimits[domain.id]??''}
                      placeholder={`All ${count}`} aria-describedby={`question-count-help-${profile.id}-${domain.id}`}
                      onChange={event=>setQuestionLimits(before=>{
                        const next={...before};
                        if(event.target.value==='')delete next[domain.id];
                        else next[domain.id]=Number(event.target.value);
                        return next;
                      })}
                      className="input w-32 min-w-0"/>
                    <span className="text-xs muted">/ {count} available</span>
                    {questionLimits[domain.id]!==undefined&&<button className="text-xs font-semibold text-brand-700 dark:text-sky-300 underline underline-offset-2" type="button" onClick={()=>setQuestionLimits(before=>{const next={...before};delete next[domain.id];return next;})}>All</button>}
                  </div>
                  <p id={`question-count-help-${profile.id}-${domain.id}`} className="text-xs muted mt-2">{questionIds[domain.id]?'Manual selection: choose exactly the configured number of published questions.':questionLimits[domain.id]===undefined?'All published questions will be included automatically.':`${configuredQuestionCount(count,questionLimits[domain.id])} questions will be selected automatically across the published inventory.`}</p>
                  <div className="flex gap-3 flex-wrap mt-3">
                    {questionIds[domain.id]?<button type="button" className="text-xs font-bold text-brand-700 dark:text-sky-300 underline underline-offset-2" onClick={()=>setQuestionIds(before=>{const next={...before};delete next[domain.id];return next;})}>Use automatic selection</button>
                      :<button type="button" disabled={!count||!Number.isSafeInteger(questionLimits[domain.id]??count)||(questionLimits[domain.id]??count)<1||(questionLimits[domain.id]??count)>count} className="text-xs font-bold text-brand-700 dark:text-sky-300 underline underline-offset-2 disabled:opacity-50" onClick={()=>setQuestionIds(before=>({...before,[domain.id]:selectScopedQuestions(bank,[domain.id],{[domain.id]:questionLimits[domain.id]??count}).map(q=>q.id)}))}>Choose exact questions</button>}
                  </div>
                  {questionIds[domain.id]&&<QuestionSelectionPicker idPrefix={`client-${profile.id}-${domain.id}`} questions={bank.filter(q=>q.domain===domain.id&&q.detailedAssessment)} selectedIds={questionIds[domain.id]} target={questionLimits[domain.id]??count} onChange={ids=>setQuestionIds(before=>({...before,[domain.id]:ids}))}/>}
                </div>}
              </div>;
            })}</div>
            <div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={()=>setPreview(v=>!v)}>{preview?'Hide preview':'Preview assessment'}</button><button className="btn-primary" disabled={saving||selected.length===0} onClick={()=>void save()}><ShieldCheck size={17}/>{saving?'Saving…':'Save configuration'}</button></div>
            {preview&&<div className="soft-panel p-4 text-sm"><h4 className="font-bold">Client assessment preview</h4><p className="muted mb-3">{selected.length} selected area(s) · {selected.reduce((total,id)=>total+configuredQuestionCount(bank.filter(q=>q.domain===id&&q.detailedAssessment).length,questionLimits[id]),0)} questions planned</p>{selected.map(id=><p key={id} className="mt-2">{domains.find(d=>d.id===id)?.label||id} — {configuredQuestionCount(bank.filter(q=>q.domain===id&&q.detailedAssessment).length,questionLimits[id])} of {bank.filter(q=>q.domain===id&&q.detailedAssessment).length} Business Assessment questions {questionIds[id]?'(manually selected)':'(automatic)'}</p>)}</div>}
          </div>}
        </article>;
      })}
      {!filtered.length&&<div className="panel p-8 text-center muted">{loading?'Loading clients…':'No clients match these filters.'}</div>}
    </section>
  </div>;
}
