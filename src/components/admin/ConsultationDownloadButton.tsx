import {useRef,useState} from 'react';
import {Download} from 'lucide-react';
import {readSavedConsultationForExport,studioError} from '../../services/consultationService';

export function ConsultationDownloadButton({id,disabled=false}:{id:string;disabled?:boolean}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const inFlight=useRef(false);
  const download=async()=>{
    if(disabled||inFlight.current)return;
    inFlight.current=true;setBusy(true);setError('');
    try{
      const {downloadConsultationReview}=await import('../../services/consultationExport');
      const {consultation,items}=await readSavedConsultationForExport(id);
      downloadConsultationReview(consultation,items);
    }catch(e){setError(studioError(e,'Unable to download the saved consultation. Please try again.'));}
    finally{inFlight.current=false;setBusy(false);}
  };
  return <div className="space-y-1">
    <button type="button" className="btn-secondary" disabled={disabled||busy} aria-busy={busy} onClick={()=>void download()}><Download size={16}/>{busy?'Preparing Excel…':'Download Excel'}</button>
    {error&&<p role="alert" className="text-xs text-rose-700 dark:text-rose-300 max-w-xs break-words">{error}</p>}
  </div>;
}
