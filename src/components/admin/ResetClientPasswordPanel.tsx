import {useState} from 'react';
import {Check,ClipboardCopy,Eye,EyeOff,KeyRound,ShieldAlert,X} from 'lucide-react';
import {resetCloudClientPassword,type ClientProfile} from '../../services/cloudService';

type Props={profile:ClientProfile;onClose:()=>void};
/** Password is kept only in component memory, shown once, and never stored on the profile. */
export function ResetClientPasswordPanel({profile,onClose}:Props){
  const [typed,setTyped]=useState(''),[temporary,setTemporary]=useState<string|null>(null);
  const [busy,setBusy]=useState(false),[visible,setVisible]=useState(false),[copied,setCopied]=useState(false),[error,setError]=useState('');
  const confirmation=profile.username||'RESET';
  const confirmed=typed.trim().toUpperCase()===confirmation.toUpperCase();
  async function reset(){
    if(!confirmed||busy||temporary)return;
    setBusy(true);setError('');
    try{setTemporary(await resetCloudClientPassword(profile.id));setTyped('');}
    catch(e){setError(e instanceof Error?e.message:'Unable to reset password. Please retry.');}
    finally{setBusy(false);}
  }
  async function copy(){
    if(!temporary)return;
    try{await navigator.clipboard.writeText(temporary);setCopied(true);}
    catch{setError('Clipboard access was blocked. Reveal and copy the password manually.');}
  }
  return <div className="rounded-2xl border-2 border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-[#142f45] p-4 sm:p-5 space-y-4" aria-label={`Reset password for ${profile.display_name}`}>
    <div className="flex justify-between items-start gap-3">
      <div><h3 className="font-extrabold flex items-center gap-2"><KeyRound size={18}/>Reset client password</h3>
        <p className="text-sm muted mt-1">{profile.display_name} {profile.username?`· ${profile.username}`:''}</p></div>
      <button type="button" className="btn-secondary" aria-label="Close password reset" onClick={onClose}><X size={17}/></button>
    </div>
    {!temporary?<>
      {!profile.is_active&&<p className="text-sm font-semibold text-amber-800 dark:text-amber-300">This account is inactive. Resetting its password will not reactivate it; use Reactivate separately when appropriate.</p>}
      <p className="text-sm">This immediately replaces the current password. A secure temporary password will be generated and shown <strong>only once</strong>. The client must choose a private replacement within 24 hours.</p>
      <div className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300"><ShieldAlert size={18} className="shrink-0 mt-0.5"/><span>Confirm the person's identity through a trusted channel before sharing the new password. A reset does not automatically revoke every existing session.</span></div>
      <div><label htmlFor={`confirm-password-reset-${profile.id}`} className="field-label">Type <strong>{confirmation}</strong> to confirm</label>
        <input id={`confirm-password-reset-${profile.id}`} className="input" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={typed} onChange={e=>setTyped(e.target.value)} placeholder={confirmation}/></div>
      <button type="button" className="btn-primary" disabled={!confirmed||busy} onClick={()=>void reset()}><KeyRound size={17}/>{busy?'Resetting…':'Generate temporary password & reset'}</button>
    </>:<>
      <p role="status" className="text-sm font-bold text-teal-700 dark:text-teal-300">Password reset completed. Copy the temporary password now; it cannot be retrieved later.</p>
      <label className="field-label" htmlFor={`temporary-password-${profile.id}`}>One-time temporary password</label>
      <div className="flex flex-wrap gap-2">
        <input id={`temporary-password-${profile.id}`} className="input flex-1 min-w-[180px] font-mono" type={visible?'text':'password'} readOnly value={temporary} autoComplete="off" onFocus={e=>e.currentTarget.select()}/>
        <button type="button" className="btn-secondary" onClick={()=>setVisible(v=>!v)} aria-label={visible?'Hide temporary password':'Show temporary password'}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
        <button type="button" className="btn-secondary" onClick={()=>void copy()}>{copied?<Check size={17}/>:<ClipboardCopy size={17}/>} {copied?'Copied':'Copy'}</button>
      </div>
      <p className="text-xs muted">Share privately, never in ordinary email. For security, clear the clipboard after sharing. Closing this panel clears the displayed password.</p>
      <button type="button" className="btn-primary" onClick={onClose}>Done — close password display</button>
    </>}
    {error&&<p className="text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>}
  </div>;
}
