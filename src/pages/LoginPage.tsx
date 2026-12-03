import {useEffect,useState,type FormEvent} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {ArrowRight,BarChart3,CheckCircle2,Eye,EyeOff,LockKeyhole,ShieldCheck,Sparkles} from 'lucide-react';
import {useAuth} from '../auth/AuthProvider';
import {appConfig} from '../config/appConfig';
import '../styles/tsg-brand-surfaces.css';

function returnPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value === '/login') return '/';
  return value;
}

export function LoginPage() {
  const {user,ready,signIn} = useAuth();
  const [submitting,setSubmitting]=useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier,setIdentifier] = useState('');
  const [password,setPassword] = useState('');
  const [showPassword,setShowPassword] = useState(false);
  const [error,setError] = useState('');
  const destination = returnPath((location.state as {from?: unknown} | null)?.from);
  useEffect(()=>{if(user)navigate(destination,{replace:true});},[user,navigate,destination]);
  if (!ready || user) return <div className="min-h-screen flex items-center justify-center">Loading workspace…</div>;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (!await signIn(identifier,password)) setError('Sign-in failed. Check your username or email and password, or contact your administrator.');
    } catch {setError('Sign-in service is unavailable. Please try again.');}
    finally {setSubmitting(false);}
  }

  return <div className="tsg-brand-login min-h-[100dvh] bg-[#f2f6fb] text-[#122843] flex flex-col lg:flex-row">
    <section className="tsg-brand-login-panel relative isolate overflow-hidden bg-[#081c32] text-white lg:w-[52%] xl:w-[56%] lg:min-h-[100dvh] flex flex-col justify-between px-6 py-5 sm:px-10 sm:py-10 xl:px-16 xl:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-56 -right-44 w-[540px] h-[540px] rounded-full bg-[#1257a5]/30 blur-3xl"/>
        <div className="absolute -bottom-64 -left-48 w-[560px] h-[560px] rounded-full bg-[#5de0e6]/20 blur-3xl"/>
        <div className="absolute top-[26%] right-[-12%] h-[420px] w-[420px] rotate-45 rounded-[80px] border border-white/10"/>
        <div className="absolute top-[30%] right-[-8%] h-[360px] w-[360px] rotate-45 rounded-[65px] border border-white/10"/>
      </div>
      <div className="relative flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 border border-white/15 shadow-lg"><Sparkles size={21} className="text-[#86e1df]"/></span>
        <div><p className="font-bold tracking-wide text-sm sm:text-base">Transcend Solution Group</p><p className="text-[11px] text-[#a9c7dd] tracking-[.12em] uppercase mt-0.5">Business Improvement Studio</p></div>
      </div>
      <div className="relative w-full max-w-[570px] mx-auto py-4 sm:py-9 lg:py-12">
        <div className="flex justify-center lg:justify-start">
          <div className="tsg-brand-logo-plate"><img src="/assets/tsg-logo-brand.png" alt="Transcend Solution Group logo" className="block w-[96px] sm:w-[170px] lg:w-[205px] h-auto"/></div>
        </div>
        <div className="hidden sm:inline-flex items-center gap-2 border border-[#6de2e1]/30 bg-[#65ced3]/10 text-[#a4ebec] px-3.5 py-1.5 rounded-full font-semibold text-xs tracking-wide mt-6 lg:mt-8"><span className="h-1.5 w-1.5 rounded-full bg-[#6ddad5]"/>YOUR BUSINESS, IN FOCUS</div>
        <h1 className="hidden sm:block text-[34px] sm:text-[44px] xl:text-[54px] font-extrabold leading-[1.13] tracking-tight mt-5">A clearer picture.<br/><span className="tsg-brand-accent text-[#76dfdf]">A stronger future.</span></h1>
        <p className="hidden lg:block text-[#c1d2e3] text-sm sm:text-base xl:text-lg leading-relaxed max-w-[480px] mt-5">See where your business stands, uncover opportunities, and move forward with an improvement plan built on meaningful insights.</p>
        <div className="hidden lg:grid grid-cols-3 gap-3 mt-10 max-w-[480px]">
          {[{icon:ShieldCheck,name:'Assess',sub:'Understand your position'},{icon:BarChart3,name:'Discover',sub:'Find what matters'},{icon:CheckCircle2,name:'Improve',sub:'Plan the next step'}].map(({icon:Icon,name,sub})=><div key={name} className="rounded-2xl border border-white/15 bg-white/[.065] backdrop-blur-sm p-4"><Icon size={22} className="text-[#84e6e4] mb-3"/><p className="font-bold text-sm">{name}</p><p className="text-[11px] text-[#b4cbdd] leading-4 mt-1">{sub}</p></div>)}
        </div>
      </div>
      <p className="relative hidden lg:block text-xs text-[#a2bdd1]">© {new Date().getFullYear()} {appConfig.consultant.companyName}. All rights reserved.</p>
    </section>

    <section className="tsg-brand-login-form flex-1 min-w-0 flex flex-col justify-center items-center px-5 py-10 sm:px-10 lg:px-12 xl:px-20">
      <div className="w-full max-w-[440px]">
        <div className="flex items-center gap-2 text-[#1e699b] font-bold tracking-[.15em] text-[11px] uppercase mb-5"><LockKeyhole size={15}/> Workspace access</div>
        <h2 className="text-[33px] sm:text-[40px] font-extrabold tracking-tight leading-tight text-[#10263e]">Welcome back<span className="text-[#1682c8]">.</span></h2>
        <p className="mt-3 text-[#5c7186] text-sm sm:text-base leading-relaxed">Sign in to continue to your business assessment workspace.</p>
        <form onSubmit={handleSubmit} className="mt-9 space-y-5" noValidate>
          <div><label htmlFor="login-identifier" className="block text-sm font-bold text-[#243e58] mb-2">Username or email</label>
            <input id="login-identifier" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={identifier} onChange={event=>{setIdentifier(event.target.value);setError('');}} placeholder="Enter your username or email" className="w-full h-[54px] rounded-2xl border border-[#d4e0ec] bg-white px-4 text-[#132943] shadow-sm outline-none focus:border-[#2c89c8] focus:ring-4 focus:ring-[#268ace]/15 transition placeholder:text-[#94a3b5]"/></div>
          <div><div className="flex items-center justify-between mb-2"><label htmlFor="login-password" className="block text-sm font-bold text-[#243e58]">Password</label></div>
            <div className="relative"><input id="login-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" required value={password} onChange={event=>{setPassword(event.target.value);setError('');}} placeholder="Enter your password" className="w-full h-[54px] rounded-2xl border border-[#d4e0ec] bg-white pl-4 pr-14 text-[#132943] shadow-sm outline-none focus:border-[#2c89c8] focus:ring-4 focus:ring-[#268ace]/15 transition placeholder:text-[#94a3b5]"/>
              <button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} className="absolute right-2 top-1/2 -translate-y-1/2 p-3 rounded-xl text-[#62768e] hover:text-[#135f99] hover:bg-[#ecf5fb] transition">{showPassword?<EyeOff size={20}/>:<Eye size={20}/>}</button></div></div>
          {error&&<div role="alert" className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm leading-relaxed text-red-800"><span aria-hidden="true">!</span>{error}</div>}
          <button type="submit" disabled={submitting} className="tsg-brand-login-submit group w-full h-[56px] flex items-center justify-center gap-2 rounded-2xl bg-[#0f5ba7] hover:bg-[#0c4a8c] text-white font-bold text-base shadow-[0_12px_26px_rgba(15,91,167,.22)] transition focus-visible:outline-offset-4">{submitting?'Signing in…':'Sign in to workspace'} <ArrowRight size={19} className="group-hover:translate-x-1 transition-transform"/></button>
        </form>
        <div className="flex items-start gap-3 mt-8 pt-6 border-t border-[#d9e3ed]"><span className="w-9 h-9 shrink-0 rounded-xl bg-[#e3f0fa] flex items-center justify-center text-[#206caa]"><ShieldCheck size={18}/></span><p className="text-xs leading-5 text-[#657a90]">Need access? Contact your Transcend Solution Group representative for your sign-in details.</p></div>
      </div>
      <p className="mt-12 text-xs text-[#7990a4] lg:hidden text-center">© {new Date().getFullYear()} {appConfig.consultant.companyName}</p>
    </section>
  </div>;
}
