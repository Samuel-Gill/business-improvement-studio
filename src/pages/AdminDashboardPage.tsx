import {useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Plus,Upload,Download,FileDown,Trash2,ChartNoAxesColumnIncreasing,ClipboardCheck,Building2,ShieldAlert,Eye,Search,Database,TestTube2,FileText} from 'lucide-react';
import {useStudioStore} from '../store/useStudioStore';
import {appConfig} from '../config/appConfig';
import {analyzeAssessment} from '../services/scoringService';
import {downloadReport} from '../services/pdfService';
import {validateQuestionBank} from '../services/assessmentService';
import type {AssessmentRecord} from '../types/assessment';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
const niceDate=(s?:string)=>s?new Date(s).toLocaleDateString():'—';
export function AdminDashboardPage(){const navigate=useNavigate();const records=useStudioStore(s=>s.records),seed=useStudioStore(s=>s.seedDemo),reset=useStudioStore(s=>s.resetDemo),remove=useStudioStore(s=>s.removeRecord),importRecords=useStudioStore(s=>s.importRecords),fileRef=useRef<HTMLInputElement>(null);
  const [filter,setFilter]=useState('all'),[search,setSearch]=useState(''),[message,setMessage]=useState('');
  const visible=records.filter(r=>(filter==='all'||filter===r.type||filter==='demo'&&r.isDemo||filter==='real'&&!r.isDemo)&&`${r.company.organizationName} ${r.company.contactEmail}`.toLowerCase().includes(search.toLowerCase()));
  const live=records.filter(r=>!r.isDemo),completed=live.filter(r=>r.stage==='submitted'),avg=completed.map(analyzeAssessment).map(s=>s.overall).filter((v):v is number=>v!==null);
  const average=avg.length?(avg.reduce((a,b)=>a+b,0)/avg.length).toFixed(2):'—';
  const downloadJSON=(record?:AssessmentRecord)=>{
    const payload=JSON.stringify(record||records,null,2);const url=URL.createObjectURL(new Blob([payload],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=record?`assessment-${record.id}.json`:'bis-all-local-assessments.json';a.click();URL.revokeObjectURL(url);
  };
  const importJSON=async (file?:File)=>{
    if(!file)return;if(file.size>4_000_000){setMessage('Please choose a JSON file smaller than 4 MB.');return;}
    try{const data=JSON.parse(await file.text()) as unknown;const array=Array.isArray(data)?data:[data];
      if(!array.length||array.length>100||!array.every(isValidRecord))throw new Error('Invalid assessment file structure or question configuration.');
      const imported=(array as AssessmentRecord[]).map(r=>({...r,importedFromFile:true}));
      await importRecords(imported);setMessage(`Imported ${imported.length} local record(s). Imported data is not synchronized with other browsers.`);
    }catch(err){setMessage(err instanceof Error?err.message:'Cannot import selected file.');}
    if(fileRef.current)fileRef.current.value='';
  };
  const deleteOne=async(r:AssessmentRecord)=>{if(window.confirm(`Delete the LOCAL record for ${r.company.organizationName}? This cannot be undone unless you exported it.`))await remove(r.id);};
  return <div className="space-y-6"><PageHeading eyebrow="ADMIN / LOCAL WORKSPACE" title="Assessment workspace" description="Review responses and reports saved in this browser. This is not a secure shared admin portal or a synchronized submission inbox. Email attachments must be retrieved from the configured mailbox."
    action={<button className="btn-primary" onClick={()=>navigate('/assess')}><Plus size={18}/>New assessment</button>}/>
    <InfoBanner tone="warning"><strong>Local-only administration:</strong> Records here belong to this browser's IndexedDB, and anyone using this device/browser profile may access them. Deploy behind proper authentication before using this route for confidential centralized administration.</InfoBanner>
    {message&&<InfoBanner>{message}</InfoBanner>}
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[
      {label:'Real assessments',value:live.length,icon:Building2,sub:'Excludes fiction-based demos'},
      {label:'Completed real submissions',value:completed.length,icon:ClipboardCheck,sub:'Submitted on this browser'},
      {label:'Quick / Detailed',value:`${live.filter(r=>r.type==='quick').length} / ${live.filter(r=>r.type==='detailed').length}`,icon:ChartNoAxesColumnIncreasing,sub:'Local assessment types'},
      {label:'Average maturity',value:average,icon:ShieldAlert,sub:'Submitted, scored real records'}
    ].map(({label,value,icon:Icon,sub})=><div key={label} className="panel p-5"><div className="flex justify-between gap-3 muted text-sm"><span className="font-semibold">{label}</span><Icon size={19} className="text-brand-600 dark:text-sky-300"/></div><div className="text-3xl font-extrabold mt-6 text-navy-900 dark:text-white">{value}</div><div className="muted text-xs mt-2">{sub}</div></div>)}</div>
    <div className="panel p-5 sm:p-6"><div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between"><div><h2 className="font-bold text-lg">Submissions</h2><p className="muted text-sm mt-1">Preview, export or remove data stored on this device.</p></div>
      <div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={()=>fileRef.current?.click()}><Upload size={16}/>Import JSON</button>
        <input ref={fileRef} className="hidden" type="file" accept=".json,application/json" aria-label="Import assessment JSON" onChange={e=>void importJSON(e.currentTarget.files?.[0])}/>
        <button className="btn-secondary" disabled={!records.length} onClick={()=>downloadJSON()}><Download size={16}/>Export all</button>
        <button className="btn-secondary" onClick={async()=>{await seed();setMessage('Fictional Riverbend Supply Co. Quick and Detailed examples loaded.');}}><TestTube2 size={16}/>Load demo</button>
        <button className="btn-secondary" disabled={!records.some(r=>r.isDemo)} onClick={async()=>{await reset();setMessage('Demo data removed.');}}><Trash2 size={16}/>Reset demo</button></div></div>
      <div className="flex flex-col sm:flex-row gap-3 mt-6 mb-5"><div className="relative flex-1"><Search className="absolute top-3.5 left-3 text-slate-400" size={17}/><input className="input pl-10" aria-label="Search organizations" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search organization or email"/></div>
        <select className="input sm:w-44" value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter records"><option value="all">All records</option><option value="real">Real only</option><option value="demo">Demo only</option><option value="quick">Quick</option><option value="detailed">Detailed</option></select></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[770px] text-sm text-left"><thead><tr className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#1b3449] border-y border-slate-200 dark:border-slate-700"><th className="p-4">Organization</th><th className="p-4">Type</th><th className="p-4">Maturity</th><th className="p-4">Status</th><th className="p-4">Date</th><th className="p-4 text-right">Actions</th></tr></thead>
        <tbody>{visible.map(r=>{const s=analyzeAssessment(r);return <tr key={r.id} className="border-b border-slate-100 dark:border-slate-700 last:border-0">
          <td className="p-4"><div className="font-bold text-navy-900 dark:text-white">{r.company.organizationName}{r.isDemo&&<span className="tiny-badge ml-2">DEMO</span>}{r.importedFromFile&&<span className="tiny-badge ml-2">Imported</span>}</div><div className="muted text-xs mt-1">{r.company.industry}</div></td>
          <td className="p-4 capitalize">{r.type}</td><td className="p-4 font-bold">{s.overall?.toFixed(2)||'—'}</td>
          <td className="p-4"><span className="tiny-badge capitalize">{r.stage}</span><div className="text-xs muted mt-1">Email: {r.emailStatus.replace('_',' ')}</div></td>
          <td className="p-4 muted">{niceDate(r.submittedAt||r.updatedAt)}</td>
          <td className="p-4"><div className="flex justify-end gap-2">
            <button className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700" title="Preview assessment" aria-label="Preview assessment" onClick={()=>navigate(r.stage==='submitted'?`/results/${r.id}`:`/assess/questions/${r.id}`)}><Eye size={18}/></button>
            {appConfig.reports.allowAdminDownload&&<button className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700" title="Download administrator PDF" aria-label="Download administrator PDF" onClick={()=>void downloadReport(r,'admin')}><FileDown size={18}/></button>}
            <button className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700" title="Export raw record" aria-label="Export raw record" onClick={()=>downloadJSON(r)}><FileText size={18}/></button>
            <button className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600" title="Delete local record" aria-label="Delete local record" onClick={()=>void deleteOne(r)}><Trash2 size={18}/></button>
          </div></td>
        </tr>;})}</tbody></table>
        {!visible.length&&<div className="text-center px-4 py-14 muted">No matching local records. Load fictional demo data to explore the full experience.</div>}
      </div>
    </div>
    <div className="panel p-6 grid md:grid-cols-2 gap-5"><div className="flex gap-4"><Database className="shrink-0 text-brand-600 dark:text-sky-300"/><div><h3 className="font-bold">Storage and sync limitations</h3><p className="muted text-sm mt-2">Reports emailed to the administrator do not appear here on other devices. Import an assessment JSON export to review it locally. A real multi-user admin workspace requires authentication and secure shared storage.</p></div></div>
      <div className="flex gap-4"><FileText className="shrink-0 text-brand-600 dark:text-sky-300"/><div><h3 className="font-bold">Report controls</h3><p className="muted text-sm mt-2">Client and administrator download permissions are separately configured. A browser-only option hides buttons but cannot securely restrict access to data already on the client.</p></div></div></div>
  </div>;
}
function isValidRecord(x:unknown):x is AssessmentRecord{
  if(!x||typeof x!=='object')return false;
  const r=x as Partial<AssessmentRecord>;
  return typeof r.id==='string'&&r.id.length<140&&typeof r.company?.organizationName==='string'&&
    typeof r.company?.contactEmail==='string'&&['quick','detailed'].includes(r.type||'')&&
    Array.isArray(r.questionSnapshot)&&r.questionSnapshot.length>0&&r.questionSnapshot.length<=250&&
    validateQuestionBank(r.questionSnapshot).length===0&&r.answers!==null&&typeof r.answers==='object'&&
    ['draft','submitted'].includes(r.stage||'');
}
