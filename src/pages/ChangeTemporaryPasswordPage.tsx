import {useState,type FormEvent} from 'react';
import {KeyRound,Eye,EyeOff,LogOut,ShieldCheck} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {completeClientPasswordReset} from '../services/cloudService';
import {validClientReplacementPassword} from '../../supabase/functions/_shared/clientPasswordReset';

/** Minimal isolated route: a reset-required client never loads the assessment workspace. */
export function ChangeTemporaryPasswordPage(){
  const {signOut,refreshIdentity}=useAuth();
  const [temporary,setTemporary]=useState('');
  const [password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  const [visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event:FormEvent){
    event.preventDefault();setError('');
    if(!temporary){setError('Enter the temporary password provided by your administrator.');return;}
    if(!validClientReplacementPassword(password)){setError('Use 12–128 characters, including uppercase, lowercase, a number and a symbol.');return;}
    if(password!==confirmation){setError('The passwords do not match.');return;}
    setBusy(true);
    try{
      await completeClientPasswordReset(temporary,password);
      setTemporary('');setPassword('');setConfirmation('');
      // Re-fetch server-verified identity and reset flag before accessing the workspace.
      refreshIdentity();
    }catch(e){setError(e instanceof Error?e.message:'Unable to update your password. Please try again.');}
    finally{setBusy(false);}
  }
  return <main className="min-h-screen bg-slate-50 dark:bg-[#0d2134] flex items-center justify-center px-4 py-10">
    <section className="panel p-6 sm:p-9 w-full max-w-lg space-y-5" aria-label="Set a new password">
      <div className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-[#193b53] flex items-center justify-center"><KeyRound className="text-brand-600 dark:text-sky-300" size={24}/></div>
      <div><h1 className="text-2xl font-extrabold">Choose your own password</h1><p className="muted mt-2 text-sm">Your TSG administrator reset your sign-in password. Replace the temporary password within 24 hours before continuing to your assessment workspace.</p></div>
      {error&&<div role="alert" className="text-sm rounded-xl border border-red-200 bg-red-50 text-red-800 p-3">{error}</div>}
      <form onSubmit={e=>void submit(e)} className="space-y-4">
        <div><label htmlFor="reset-current-temporary" className="field-label">Temporary password from TSG</label>
          <input id="reset-current-temporary" className="input" type={visible?'text':'password'} autoComplete="current-password" required value={temporary} onChange={e=>setTemporary(e.target.value)} placeholder="Enter the temporary password provided to you"/>
          <p className="muted text-xs mt-2">For your security, you must confirm possession of the temporary password, not just an already-open browser session.</p>
        </div>
        <div><label htmlFor="reset-new-password" className="field-label">New password</label>
          <div className="flex gap-2"><input id="reset-new-password" className="input flex-1" type={visible?'text':'password'} autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter a new private password"/>
            <button className="btn-secondary" type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(x=>!x)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
          <p className="muted text-xs mt-2">12–128 characters, with upper- and lowercase letters, a number and a symbol. Use a unique password.</p>
        </div>
        <div><label htmlFor="reset-password-confirmation" className="field-label">Confirm new password</label>
          <input id="reset-password-confirmation" className="input" type={visible?'text':'password'} autoComplete="new-password" required value={confirmation} onChange={e=>setConfirmation(e.target.value)} placeholder="Re-enter your new password"/>
        </div>
        <button type="submit" className="btn-primary w-full justify-center" disabled={busy||!password||!confirmation}><ShieldCheck size={18}/>{busy?'Saving password…':'Save new password'}</button>
      </form>
      <button type="button" className="text-sm text-brand-700 dark:text-sky-300 font-semibold flex items-center gap-2" onClick={()=>void signOut()}><LogOut size={16}/>Sign out instead</button>
    </section>
  </main>;
}
