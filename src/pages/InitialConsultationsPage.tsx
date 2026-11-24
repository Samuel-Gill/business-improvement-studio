import {useEffect,useMemo,useState,type FormEvent} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ArrowRight,FileSpreadsheet,Plus,Search,Upload} from 'lucide-react';
import type {WorkBook} from 'xlsx';
import {InfoBanner,PageHeading} from '../components/ui/Elements';
import {ConsultationDownloadButton} from '../components/admin/ConsultationDownloadButton';
import {findConsultationClients,importInitialConsultation,listInitialConsultations,studioError} from '../services/consultationService';
import {extractConsultationRows,getWorkbookColumns,IMPORT_FIELDS,parseConsultationWorkbook,suggestColumnMapping,type ColumnMapping} from '../services/consultationWorkbook';
import {CONSULTATION_STATUS_LABELS,type ConsultationClient,type InitialConsultation} from '../types/consultation';

function ConsultationImport(){
  const navigate=useNavigate();
  const [username,setUsername]=useState(''),[matches,setMatches]=useState<ConsultationClient[]>([]),[client,setClient]=useState<ConsultationClient|null>(null);
  const [book,setBook]=useState<WorkBook|null>(null),[filename,setFilename]=useState(''),[worksheet,setWorksheet]=useState(''),[headerRow,setHeaderRow]=useState(1),[mapping,setMapping]=useState<ColumnMapping>({});
  const [title,setTitle]=useState('Initial Consultation'),[date,setDate]=useState(()=>new Date().toLocaleDateString('en-CA'));
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[searchDone,setSearchDone]=useState(false),[confirmed,setConfirmed]=useState(false),[page,setPage]=useState(0);
  const [importId,setImportId]=useState(()=>crypto.randomUUID());
  const preview=useMemo(()=>{
    if(!book)return null;
    try{return {columns:getWorkbookColumns(book,worksheet,headerRow),...extractConsultationRows(book,worksheet,headerRow,mapping)};}
    catch(e){return {columns:[],items:[],warnings:[],ignoredRows:0,errors:[studioError(e,'Unable to read worksheet.')]};}
  },[book,worksheet,headerRow,mapping]);
  useEffect(()=>{setConfirmed(false);setPage(0);setImportId(crypto.randomUUID());},[client,book,worksheet,headerRow,mapping,date,title]);
  const search=async(event:FormEvent)=>{
    event.preventDefault();setBusy(true);setError('');setClient(null);setSearchDone(false);
    try{setMatches(await findConsultationClients(username));setSearchDone(true);}
    catch(e){setError(studioError(e,'Unable to look up clients.'));}finally{setBusy(false);}
  };
  const chooseSheet=(nextBook:WorkBook,name:string,row=1)=>{
    setWorksheet(name);setHeaderRow(row);
    try{setMapping(suggestColumnMapping(getWorkbookColumns(nextBook,name,row)));}catch{setMapping({});}
  };
  const loadFile=async(file:File|undefined)=>{
    setBook(null);setFilename('');setError('');if(!file)return;setBusy(true);
    try{
      if(file.size>5*1024*1024)throw new Error('Workbook must be no larger than 5 MiB.');
      const parsed=parseConsultationWorkbook(new Uint8Array(await file.arrayBuffer()),file.name);
      setBook(parsed);setFilename(file.name);chooseSheet(parsed,parsed.SheetNames[0]);
    }catch(e){setError(studioError(e,'Cannot read this workbook.'));}finally{setBusy(false);}
  };
  const commit=async()=>{
    if(busy||!client||!preview?.items.length||preview.errors.length||!confirmed)return;
    setBusy(true);setError('');
    try{
      const id=await importInitialConsultation({importId,client,title,date,filename,worksheet,headerRow,mapping,items:preview.items});
      navigate(`/admin/consultations/${id}`,{state:{imported:true,duplicate:id!==importId}});
    }catch(e){setError(studioError(e,'Import failed. No partial consultation was saved. Retry the import.'));setBusy(false);}
  };
  return <section className="panel p-5 sm:p-7 space-y-6" aria-label="Import consultation">
    <div className="flex items-center gap-3"><FileSpreadsheet className="text-teal-600"/><h2 className="section-title">Import Consultation</h2></div>
    <InfoBanner>Choose a plain .xlsx file up to 5 MiB, with at most 2,000 questions, 64 columns and 20 worksheets. Only the selected questions and answers are saved. The original workbook is not retained.</InfoBanner>
    {error&&<div role="alert"><InfoBanner tone="warning">{error}</InfoBanner></div>}
    <form className="flex flex-wrap items-end gap-3" onSubmit={e=>void search(e)}>
      <div className="flex-1 min-w-48"><label className="field-label" htmlFor="consultation-client-username">1. Find client by username</label><input id="consultation-client-username" className="input" placeholder="E.g. TSG01" minLength={2} maxLength={32} required value={username} onChange={e=>{setUsername(e.target.value);setClient(null);setSearchDone(false);setMatches([]);}}/></div>
      <button className="btn-secondary" disabled={busy||username.trim().length<2}><Search size={17}/>Find client</button>
    </form>
    {searchDone&&!matches.length&&<p role="status" className="muted text-sm">No client usernames match. Check the username in Clients.</p>}
    {!!matches.length&&<div className="grid sm:grid-cols-2 gap-3" aria-label="Matched clients">{matches.map(match=><button key={match.id} type="button" disabled={!match.is_active||busy} aria-pressed={client?.id===match.id}
      onClick={()=>setClient(match)} className={`rounded-xl border-2 text-left p-4 disabled:opacity-60 ${client?.id===match.id?'border-teal-500 bg-teal-50 dark:bg-teal-950/30':'border-slate-200 dark:border-slate-600'}`}>
      <strong className="block">{match.username} · {match.display_name}</strong><span className="text-sm muted block mt-1">{match.organization_name||'Organization profile not yet provided'}</span><span className="text-xs muted">{match.is_active?client?.id===match.id?'Selected client':'Select this client':'Inactive — reactivate in Clients to import'}</span>
    </button>)}</div>}
    {client&&<><div className="soft-panel p-4 text-sm"><strong>Importing for {client.display_name} ({client.username})</strong><p className="muted mt-1">{client.organization_name||'Organization not provided'}{client.industry?` · ${client.industry}`:''}</p></div>
      <div className="grid sm:grid-cols-2 gap-4"><label className="field-label">Consultation title<input className="input" disabled={busy} value={title} maxLength={200} onChange={e=>setTitle(e.target.value)}/></label><label className="field-label">Consultation date<input type="date" className="input" required disabled={busy} value={date} onChange={e=>setDate(e.target.value)}/></label></div>
      <label className="field-label">2. Choose Excel workbook<input type="file" accept=".xlsx" disabled={busy} className="input mt-2" onChange={e=>void loadFile(e.target.files?.[0])}/></label>
    </>}
    {client&&book&&<>
      <div className="grid sm:grid-cols-2 gap-4"><label className="field-label">3. Worksheet<select className="input" disabled={busy} value={worksheet} onChange={e=>chooseSheet(book,e.target.value)}>{book.SheetNames.map(name=><option key={name}>{name}</option>)}</select></label>
        <label className="field-label">Header row (1–50)<input type="number" min={1} max={50} className="input" disabled={busy} value={headerRow} onChange={e=>chooseSheet(book,worksheet,Number(e.target.value))}/></label></div>
      <div><h3 className="font-bold mb-3">4. Verify column mapping</h3><p className="muted text-sm mb-4">Select the column containing each field. The question column is required; other columns may be left unmapped.</p>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{IMPORT_FIELDS.map(field=><label className="field-label" key={field.key}>{field.label}<select className="input" disabled={busy} value={mapping[field.key]??''} onChange={e=>setMapping(previous=>{const next={...previous};if(e.target.value==='')delete next[field.key];else next[field.key]=Number(e.target.value);return next;})}>
          <option value="">Not mapped</option>{preview?.columns.map(column=><option key={column.index} value={column.index}>{column.label}</option>)}</select></label>)}</div>
      </div>
      {preview&&<div className="space-y-4">
        {!!preview.errors.length&&<div role="alert"><InfoBanner tone="warning"><strong>Resolve these issues before importing:</strong><ul className="list-disc pl-5 mt-2 max-h-56 overflow-y-auto">{preview.errors.map((issue,i)=><li key={i}>{issue}</li>)}</ul></InfoBanner></div>}
        {!!preview.warnings.length&&<InfoBanner tone="warning"><details><summary className="cursor-pointer">{preview.warnings.length} formula warning(s) — verify cached values</summary><ul className="list-disc pl-5 mt-2 max-h-48 overflow-y-auto">{preview.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul></details></InfoBanner>}
        <div className="flex flex-wrap gap-2"><span className="tiny-badge">{preview.items.length} questions</span><span className="tiny-badge">{preview.items.filter(item=>item.original_answer.trim()).length} with answers</span><span className="tiny-badge">{preview.ignoredRows} blank rows ignored</span></div>
        {!!preview.items.length&&<><h3 className="font-bold">5. Review extracted questions and responses</h3><div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 max-h-[480px]">
          <table className="w-full text-sm text-left"><caption className="sr-only">Consultation import preview</caption><thead className="bg-slate-100 dark:bg-slate-800 sticky top-0"><tr>{['Row / Reference','Question','Client answer','Topic / Notes'].map(heading=><th className="p-3" key={heading}>{heading}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">{preview.items.slice(page*20,page*20+20).map(item=><tr key={item.source_row}><td className="p-3 align-top">{item.source_row}<span className="block muted">{item.question_ref}</span></td><td className="p-3 align-top whitespace-pre-wrap min-w-56 max-w-md break-words">{item.question_text}</td><td className="p-3 align-top whitespace-pre-wrap min-w-56 max-w-md break-words">{item.original_answer||'No answer'}</td><td className="p-3 align-top whitespace-pre-wrap min-w-40 max-w-xs break-words">{item.topic}{item.imported_notes&&<p className="muted mt-2">{item.imported_notes}</p>}</td></tr>)}</tbody></table>
        </div><div className="flex gap-3 items-center"><button className="btn-secondary" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Previous rows</button><span className="text-xs muted">{page*20+1}–{Math.min(page*20+20,preview.items.length)} of {preview.items.length}</span><button className="btn-secondary" disabled={(page+1)*20>=preview.items.length} onClick={()=>setPage(n=>n+1)}>Next rows</button></div></>}
        <label className="flex gap-3 items-start text-sm"><input className="mt-1 h-4 w-4" type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={busy||!!preview.errors.length}/><span>I verified the selected client, worksheet, column mapping and extracted values{preview.warnings.length?', including formula warnings':''}. An identical consultation for this date and worksheet will open its existing record.</span></label>
        <button type="button" className="btn-primary" disabled={busy||!confirmed||!!preview.errors.length||!title.trim()||!date} onClick={()=>void commit()}><Upload size={17}/>{busy?'Importing…':'Confirm Import'}</button>
      </div>}
    </>}
  </section>;
}
export function InitialConsultationsPage(){
  const location=useLocation();const deleted=location.state as {deletedConsultation?:string}|null;
  const [records,setRecords]=useState<InitialConsultation[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[importing,setImporting]=useState(false),[search,setSearch]=useState(''),[status,setStatus]=useState('all');
  const load=async()=>{setLoading(true);setError('');try{setRecords(await listInitialConsultations());}catch(e){setError(studioError(e,'Unable to load consultations.'));}finally{setLoading(false);}};
  useEffect(()=>{void load();},[]);
  const filtered=records.filter(record=>(status==='all'||record.status===status)&&`${record.title} ${record.original_username} ${record.original_client_name} ${record.original_organization_name}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="space-y-6">
    <PageHeading eyebrow="ADMIN / CONSULTANT WORKSPACE" title="Initial Consultations" description="Import client responses and keep consultant reviews in one private workspace."
      action={<button type="button" className="btn-primary" onClick={()=>setImporting(value=>!value)}><Plus size={18}/>{importing?'Close import':'Import Consultation'}</button>}/>
    {error&&<div role="alert"><InfoBanner tone="warning">{error} <button className="underline" onClick={()=>void load()}>Retry</button></InfoBanner></div>}
    {deleted?.deletedConsultation&&<div role="status"><InfoBanner tone="success">“{deleted.deletedConsultation}” and all associated questions, answers, reviews and audit history were permanently deleted. You can import the same workbook again.</InfoBanner></div>}
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[{label:'Total consultations',value:records.length},{label:'Pending review',value:records.filter(r=>r.status==='imported').length},{label:'In review',value:records.filter(r=>r.status==='in_review').length},{label:'Reviewed',value:records.filter(r=>r.status==='reviewed').length}].map(kpi=><div className="panel p-5" key={kpi.label}><p className="muted text-sm font-semibold">{kpi.label}</p><p className="text-3xl font-extrabold mt-3">{loading?'—':kpi.value}</p></div>)}</div>
    {importing&&<ConsultationImport/>}
    <section className="panel p-5 sm:p-7 space-y-4"><h2 className="section-title">Saved consultations</h2><p className="muted text-sm">Open any saved review to continue editing, or download its complete saved responses and consultant review as Excel.</p><div className="grid sm:grid-cols-[1fr_auto] gap-3"><input aria-label="Search consultations" placeholder="Search client, username, organization or title" className="input" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter consultation review status" className="input" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All review statuses</option>{Object.entries(CONSULTATION_STATUS_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
      {loading?<p role="status" className="muted p-4">Loading consultations…</p>:!filtered.length?<div className="soft-panel p-7 text-center muted">{records.length?'No consultations match these filters.':'No consultations imported yet. Choose Import Consultation to begin.'}</div>:<div className="space-y-3">{filtered.map(record=><article key={record.id} className="soft-panel p-4 flex flex-wrap items-center justify-between gap-4"><div className="min-w-0"><h3 className="font-bold break-words">{record.title}</h3><p className="text-sm muted mt-1">{record.original_organization_name||record.original_client_name} · {record.original_username}</p><p className="text-xs muted mt-2">Consultation {record.consultation_date} · Imported {new Date(record.created_at).toLocaleDateString()} · {record.reviewed_count}/{record.item_count} reviewed</p></div><div className="flex flex-wrap gap-2 items-start"><span className="tiny-badge self-center">{CONSULTATION_STATUS_LABELS[record.status]}</span><Link to={`/admin/consultations/${record.id}`} className="btn-secondary">Open saved review<ArrowRight size={16}/></Link><ConsultationDownloadButton id={record.id}/></div></article>)}</div>}
    </section>
    <p className="text-xs muted">Consultation ratings are internal to TSG and are separate from formal assessment maturity scores.</p>
  </div>;
}
