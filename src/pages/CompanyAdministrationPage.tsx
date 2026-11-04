import {useEffect,useMemo,useState,type FormEvent} from 'react';
import {Building2,CheckCircle2,ClipboardList,Plus,ShieldCheck,Users} from 'lucide-react';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {QuestionSelectionPicker} from '../components/assessment/QuestionSelectionPicker';
import {selectScopedQuestions} from '../services/assessmentQuestionLimits';
import {useStudioStore} from '../store/useStudioStore';
import {listProfiles,type ClientProfile} from '../services/cloudService';
import {addCompanyMember,assignCompanySection,createCompany,createCompanyCycle,listCompanies,listCompanyCycles,listCompanyMembers,listCompanySections,type CompanyCycle,type CompanyMember,type CompanyOrganization,type CompanySection} from '../services/companyTeams';

const industryChoices=['Professional services','Retail & ecommerce','Manufacturing','Wholesale & distribution','Construction','Hospitality','Healthcare','Education','Technology','Financial services','Nonprofit','Other'];

export function CompanyAdministrationPage(){
 const [organizations,setOrganizations]=useState<CompanyOrganization[]>([]),[members,setMembers]=useState<CompanyMember[]>([]),
  [cycles,setCycles]=useState<CompanyCycle[]>([]),[sections,setSections]=useState<CompanySection[]>([]),[profiles,setProfiles]=useState<ClientProfile[]>([]),
  [selected,setSelected]=useState(''),[name,setName]=useState(''),[industry,setIndustry]=useState(''),[cycleName,setCycleName]=useState(''),
  [linkUser,setLinkUser]=useState(''),[linkRole,setLinkRole]=useState<'company_admin'|'contributor'>('contributor'),
  [cycleId,setCycleId]=useState(''),[assignee,setAssignee]=useState(''),[domainId,setDomainId]=useState(''),[questionCount,setQuestionCount]=useState(''),[explicitIds,setExplicitIds]=useState<string[]|null>(null),
  [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true);
 const domains=useStudioStore(s=>s.domains),bank=useStudioStore(s=>s.bank);
 const reload=async()=>{const [orgs,people,allCycles,allSections,users]=await Promise.all([listCompanies(),listCompanyMembers(),listCompanyCycles(),listCompanySections(),listProfiles()]);
  setOrganizations(orgs);setMembers(people);setCycles(allCycles);setSections(allSections);setProfiles(users);
 };
 useEffect(()=>{void reload().catch(e=>setError(e instanceof Error?e.message:'Unable to load company management')).finally(()=>setLoading(false));},[]);
 const org=organizations.find(o=>o.id===selected);
 const companyMembers=members.filter(m=>m.organization_id===selected);
 const companyCycles=cycles.filter(c=>c.organization_id===selected);
 const selectedCycle=companyCycles.find(c=>c.id===cycleId);
 const assigned=sections.filter(s=>s.cycle_id===cycleId);
 const alreadyLinked=new Set(members.map(m=>m.user_id));
 const eligible=profiles.filter(p=>p.role==='client'&&p.is_active&&(!alreadyLinked.has(p.id)||companyMembers.some(m=>m.user_id===p.id)));
 const availableDomains=domains.filter(d=>d.active&&!assigned.some(s=>s.domain_id===d.id));
 const domainQuestions=useMemo(()=>bank.filter(q=>q.domain===domainId&&q.detailedAssessment),[bank,domainId]);
 const planned=domainQuestions.length;
 const chosenCount=questionCount?Number(questionCount):planned;
 const selectionValid=!explicitIds||(explicitIds.length===chosenCount&&new Set(explicitIds).size===explicitIds.length&&explicitIds.every(id=>domainQuestions.some(q=>q.id===id))&&explicitIds.every(id=>{const q=domainQuestions.find(q=>q.id===id);return !q?.conditionalRules?.some(rule=>!explicitIds.includes(rule.questionId));}));
 const userLabel=(id:string)=>{const p=profiles.find(x=>x.id===id);return p?`${p.display_name} (${p.username||p.email||'Client'})`:id;};
 const perform=async(action:()=>Promise<unknown>,success:string)=>{setBusy(true);setError('');setNotice('');try{await action();await reload();setNotice(success);}catch(e){setError(e instanceof Error?e.message:'Action could not be completed');}finally{setBusy(false);}};
 const onCreateOrg=(e:FormEvent)=>{e.preventDefault();void perform(async()=>{const id=await createCompany(name.trim(),industry.trim());setSelected(id);setName('');setIndustry('');},'Organization created. Assign its Company Administrator before creating an assessment.');};
 return <div className="space-y-6">
  <PageHeading eyebrow="ADMIN / ORGANIZATIONS" title="Company teams & consolidated assessments" description="Create a company once, link individual client logins, assign one assessment section per domain, then receive a single company-wide submission."/>
  <InfoBanner>Existing individual-client assessments remain unchanged. Linking an existing login does not merge its historical data. The company administrator reviews team submissions and completes one final company submission.</InfoBanner>
  {loading&&<p role="status" className="muted">Loading company accounts…</p>}
  {error&&<InfoBanner tone="warning">{error}</InfoBanner>}{notice&&<div role="status"><InfoBanner>{notice}</InfoBanner></div>}
  <div className="grid xl:grid-cols-[1fr_1.35fr] gap-5 items-start">
   <section className="panel p-5 sm:p-6 space-y-5">
    <div className="flex items-center gap-2"><Building2 size={21} className="text-brand-600"/><h2 className="section-title">Organizations</h2></div>
    <label className="field-label" htmlFor="company-picker">Manage existing organization</label>
    <select id="company-picker" className="input" value={selected} onChange={e=>{setSelected(e.target.value);setCycleId('');setLinkUser('');}}><option value="">Select organization</option>{organizations.map(o=><option key={o.id} value={o.id}>{o.name} · {o.industry||'Industry pending'}</option>)}</select>
    <form onSubmit={onCreateOrg} className="rounded-xl bg-slate-50 dark:bg-[#203a50] p-4 space-y-3 border border-slate-200 dark:border-slate-700">
     <h3 className="font-bold flex items-center gap-2"><Plus size={17}/>Add new organization</h3>
     <label className="field-label" htmlFor="new-org-name">Registered company name</label><input id="new-org-name" className="input" maxLength={120} minLength={2} required value={name} onChange={e=>setName(e.target.value)} placeholder="Company name"/>
     <label className="field-label" htmlFor="new-org-industry">Industry</label><select id="new-org-industry" className="input" required value={industry} onChange={e=>setIndustry(e.target.value)}><option value="">Select industry</option>{industryChoices.map(value=><option value={value} key={value}>{value}</option>)}</select>
     <button className="btn-primary" type="submit" disabled={busy||name.trim().length<2||!industry}>Create organization</button>
    </form>
   </section>
   <section className="panel p-5 sm:p-6 space-y-4">
    <div className="flex items-center gap-2"><Users size={21} className="text-brand-600"/><h2 className="section-title">Company accounts</h2></div>
    {!org?<p className="muted text-sm">Select an organization to manage its primary and department accounts.</p>:<>
     <div className="rounded-xl p-4 bg-brand-50 dark:bg-[#193b53]"><p className="font-bold">{org.name}</p><p className="muted text-sm">{org.industry||'Industry not set'} · {companyMembers.length} linked account(s)</p></div>
     {companyMembers.length>0&&<div className="space-y-2">{companyMembers.map(m=><div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex justify-between gap-3" key={m.user_id}><span className="text-sm font-medium break-words">{userLabel(m.user_id)}</span><span className="tiny-badge shrink-0">{m.member_role==='company_admin'?'Company Admin':'Contributor'}</span></div>)}</div>}
     <p className="muted text-sm">Create new logins in <strong>Clients</strong> with this organization selected, or link existing unused client accounts here.</p>
     <div className="grid sm:grid-cols-2 gap-3">
      <div><label className="field-label" htmlFor="link-user">Existing client login</label><select id="link-user" className="input" value={linkUser} onChange={e=>setLinkUser(e.target.value)}><option value="">Choose a client account</option>{eligible.map(p=><option key={p.id} value={p.id}>{userLabel(p.id)}</option>)}</select></div>
      <div><label className="field-label" htmlFor="link-role">Company role</label><select id="link-role" className="input" value={linkRole} onChange={e=>setLinkRole(e.target.value as typeof linkRole)}><option value="company_admin">Company Administrator</option><option value="contributor">Team Contributor</option></select></div>
     </div>
     <button type="button" className="btn-secondary" disabled={busy||!linkUser} onClick={()=>void perform(()=>addCompanyMember(selected,linkUser,linkRole),'Account linked to organization. Sign out and back in to activate its new workspace.')}>Link selected account</button>
    </>}
   </section>
  </div>
  {org&&<section className="panel p-5 sm:p-7 space-y-5">
   <div className="flex items-center gap-2"><ClipboardList className="text-brand-600"/><h2 className="section-title">Company assessments</h2></div>
   <p className="muted text-sm">Each company assessment is one coordinated evaluation and produces one report. Each active domain can have exactly one accountable contributor. Question sets are frozen when assigned.</p>
   <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end"><div><label className="field-label" htmlFor="cycle-name">Assessment name</label><input className="input" id="cycle-name" value={cycleName} maxLength={120} placeholder="2027 Business Assessment" onChange={e=>setCycleName(e.target.value)}/></div>
    <button type="button" className="btn-primary" disabled={busy||cycleName.trim().length<2||!companyMembers.some(m=>m.member_role==='company_admin')} onClick={()=>void perform(async()=>{const id=await createCompanyCycle(selected,cycleName);setCycleId(id);setCycleName('');},'Company assessment created.')}>Create assessment</button></div>
   <label className="field-label" htmlFor="cycle-picker">Configure company assessment</label>
   <select className="input" id="cycle-picker" value={cycleId} onChange={e=>setCycleId(e.target.value)}><option value="">Select assessment</option>{companyCycles.map(c=><option key={c.id} value={c.id}>{c.title} — {c.status==='submitted'?'Submitted to TSG':'Open'}</option>)}</select>
   {selectedCycle&&<>
    <div className="grid sm:grid-cols-3 gap-3">{[
     {label:'Assigned sections',value:assigned.length},
     {label:'Submitted by teams',value:assigned.filter(s=>s.status==='submitted').length},
     {label:'Company status',value:selectedCycle.status==='submitted'?'Submitted':'Collecting answers'}
    ].map(card=><div key={card.label} className="rounded-xl bg-slate-50 dark:bg-[#203a50] p-4"><p className="muted text-sm">{card.label}</p><p className="font-extrabold text-xl mt-2">{card.value}</p></div>)}</div>
    <div className="space-y-2">{assigned.map(s=><div key={s.id} className="border border-slate-200 dark:border-slate-700 rounded-xl p-3 flex items-center justify-between gap-3"><div><p className="font-semibold">{domains.find(d=>d.id===s.domain_id)?.label||s.domain_id}</p><p className="text-xs muted">{userLabel(s.owner_id)} · {s.question_snapshot.length} questions</p></div><span className={`tiny-badge ${s.status==='submitted'?'text-teal-700':''}`}>{s.status==='submitted'?'Submitted':'In progress'}</span></div>)}</div>
    {selectedCycle.status==='open'&&<div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
     <h3 className="font-bold">Assign a department assessment</h3><div className="grid sm:grid-cols-3 gap-3">
      <div><label className="field-label" htmlFor="section-domain">Assessment area</label><select id="section-domain" className="input" value={domainId} onChange={e=>{setDomainId(e.target.value);setQuestionCount('');setExplicitIds(null);}}><option value="">Choose a domain</option>{availableDomains.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></div>
      <div><label className="field-label" htmlFor="section-assignee">Responsible account</label><select id="section-assignee" className="input" value={assignee} onChange={e=>setAssignee(e.target.value)}><option value="">Choose account</option>{companyMembers.map(m=><option key={m.user_id} value={m.user_id}>{userLabel(m.user_id)}</option>)}</select></div>
      <div><label className="field-label" htmlFor="section-count">Question count (optional)</label><input type="number" min={1} max={planned||undefined} step={1} id="section-count" className="input" placeholder={domainId?`All ${planned}`:'Select area first'} value={questionCount} onChange={e=>setQuestionCount(e.target.value)}/></div>
     </div>
     {domainId&&planned>0&&<div className="rounded-xl bg-slate-50 dark:bg-[#203a50] border border-slate-200 dark:border-slate-700 p-3 space-y-2">
       <div className="flex justify-between items-center flex-wrap gap-2"><p className="text-sm font-semibold">Question selection</p>
         {explicitIds?<button type="button" className="text-sm font-semibold underline text-brand-700 dark:text-sky-300" onClick={()=>setExplicitIds(null)}>Use automatic selection</button>
           :<button type="button" disabled={!Number.isSafeInteger(chosenCount)||chosenCount<1||chosenCount>planned} className="text-sm font-semibold underline text-brand-700 dark:text-sky-300 disabled:opacity-50" onClick={()=>setExplicitIds(selectScopedQuestions(domainQuestions,[domainId],{[domainId]:chosenCount}).map(q=>q.id))}>Choose exact questions</button>}
       </div><p className="text-xs muted">{explicitIds?'Manual selection: choose exactly the configured number of questions.':'Automatic: questions are distributed across the published inventory.'}</p>
       {explicitIds&&<QuestionSelectionPicker idPrefix={`team-${cycleId}-${domainId}`} questions={domainQuestions} selectedIds={explicitIds} target={chosenCount} onChange={setExplicitIds}/>}
       {explicitIds&&!selectionValid&&<p className="text-xs text-amber-700 dark:text-amber-300" role="status">Complete the selection and include any conditional prerequisites before assigning.</p>}
     </div>}
     <p className="muted text-xs">A submitted section is locked. To change its assignment or scope, start a new assessment rather than rewriting submitted answers.</p>
     <button type="button" className="btn-primary" disabled={busy||!assignee||!domainId||!planned||!Number.isSafeInteger(chosenCount)||chosenCount<1||chosenCount>planned||!selectionValid} onClick={()=>void perform(async()=>{await assignCompanySection(cycleId,assignee,domainId,questionCount?Number(questionCount):undefined,explicitIds??undefined);setAssignee('');setDomainId('');setQuestionCount('');setExplicitIds(null);},'Department section assigned. It is now available to that member at next sign-in.')}>Assign section</button>
    </div>}
    {selectedCycle.status==='submitted'&&<InfoBanner><CheckCircle2 size={17} className="inline-block mr-1"/>One consolidated assessment has been submitted for TSG review. Its report is controlled through the existing release workflow.</InfoBanner>}
   </>}
  </section>}
  <InfoBanner><ShieldCheck size={17} className="inline-block mr-1"/>Only TSG administrators can create organizations, link accounts and assign domains. Company Administrators cannot access other companies, release findings or create TSG accounts.</InfoBanner>
 </div>;
}
