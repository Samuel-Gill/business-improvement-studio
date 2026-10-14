import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowRight,FileDown,ClipboardCheck} from 'lucide-react';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {useStudioStore} from '../store/useStudioStore';
import {useAuth} from '../auth/AuthProvider';
import {backendEnabled} from '../services/supabaseClient';
import {mayViewFindings} from '../services/reviewAccess';
import {downloadReport} from '../services/pdfService';

export function MyFindingsPage(){
  const navigate=useNavigate(),{user}=useAuth();
  const records=useStudioStore(s=>s.records);
  const [error,setError]=useState('');
  const ready=records.filter(r=>mayViewFindings(r,backendEnabled,user?.role==='admin')&&!r.isDemo);
  return <div className="space-y-6">
    <PageHeading eyebrow="CLIENT WORKSPACE" title="My findings" description="Your consultant-reviewed assessments. Review the analysis and download your released reports."/>
    {error&&<InfoBanner tone="warning">{error}</InfoBanner>}
    {!ready.length&&<div className="panel p-8"><h2 className="font-bold text-lg">No findings released yet</h2><p className="muted mt-3">When Transcend Solution Group marks an assessment ready for review, it will appear here.</p><button className="btn-secondary mt-5" onClick={()=>navigate('/my-assessments')}>View my assessments<ClipboardCheck size={17}/></button></div>}
    {ready.map(r=><article className="panel p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" key={r.id}>
      <div><h2 className="font-bold text-lg">{r.company.organizationName}</h2><p className="muted text-sm mt-2">{r.type==='quick'?'Quick':'Detailed'} assessment · Ready for review · {new Date(r.submittedAt||r.updatedAt).toLocaleDateString()}</p></div>
      <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={()=>navigate(`/results/${r.id}`)}>Review findings<ArrowRight size={17}/></button>
        <button className="btn-secondary" onClick={()=>void downloadReport(r,'client').catch(e=>setError(e instanceof Error?e.message:'Unable to download report'))}><FileDown size={17}/>Download PDF</button></div>
    </article>)}
  </div>;
}
