import {useEffect,useLayoutEffect,useState} from 'react';
import {NavLink,Outlet,useLocation,useNavigate} from 'react-router-dom';
import {LayoutDashboard,ClipboardCheck,ChartNoAxesCombined,BarChart3,GitBranch,Route,Settings,FileQuestion,Home,Menu,X,Sun,Moon,ChevronsRight,ShieldCheck,LogOut,UserRound,Building2,FileCheck2} from 'lucide-react';
import {appConfig,isPresentationMode} from '../../config/appConfig';
import {getQuestions,isAnswered} from '../../services/assessmentService';
import {backendEnabled} from '../../services/supabaseClient';
import {useStudioStore} from '../../store/useStudioStore';
import {useAuth} from '../../auth/AuthProvider';
import '../../styles/tsg-brand-surfaces.css';
const currentLinks=[
  {name:'Overview',to:'/',icon:Home},
  {name:'New assessment',to:'/assess',icon:ClipboardCheck},
  {name:isPresentationMode?'Consultant view':'Admin workspace',to:'/admin',icon:LayoutDashboard},
  {name:'Findings',to:'/findings',icon:ChartNoAxesCombined},
  {name:'Process map',to:'/process-map',icon:GitBranch},
  {name:'Improvement blueprint',to:'/blueprint',icon:Route},
  ...(!isPresentationMode?[{name:'Question bank',to:'/admin/questions',icon:FileQuestion},{name:'Configuration',to:'/admin/settings',icon:Settings}]:[]),
];
export function AppLayout(){
  const {user,signOut}=useAuth();
  const theme=useStudioStore(s=>s.theme),setTheme=useStudioStore(s=>s.setTheme);
  const storageError=useStudioStore(s=>s.storageError),records=useStudioStore(s=>s.records);
  const savePendingDrafts=useStudioStore(s=>s.savePendingDrafts);
  const rememberQuestionPosition=useStudioStore(s=>s.rememberQuestionPosition);
  const navigate=useNavigate();const {pathname,search}=useLocation();
  const [menu,setMenu]=useState(false),[goingHome,setGoingHome]=useState(false);
  const goHome=async()=>{
    if(goingHome)return;
    setGoingHome(true);
    try{
      // Keep the visible question as the resume point even when the client leaves
      // by clicking the logo instead of using the Previous / Next controls.
      const match=/^\/assess\/questions\/([^/]+)$/.exec(pathname);
      const record=match?records.find(r=>r.id===match[1]):undefined;
      if(record?.stage==='draft'){
        const questions=getQuestions(record);
        const requested=new URLSearchParams(search).get('n');
        const resumeIndex=record.lastQuestionId?questions.findIndex(q=>q.id===record.lastQuestionId):-1;
        const target=requested!==null?Number(requested):resumeIndex>=0?resumeIndex:Math.max(0,questions.findIndex(q=>!isAnswered(record.answers,q.id)));
        const index=Number.isFinite(target)?Math.max(0,Math.min(questions.length-1,Math.floor(target))):0;
        if(questions[index])await rememberQuestionPosition(record.id,questions[index].id);
      }
      // The assessment autosaves with a debounce. Await outstanding writes before
      // leaving so returning through Continue always loads the latest answers.
      await savePendingDrafts();
      setMenu(false);
      navigate(backendEnabled&&user?.organization?'/company':'/');
    }catch{
      // The store displays the save error. Stay on the assessment to allow retry.
    }finally{setGoingHome(false);}
  };
  const logout=async()=>{await signOut();navigate('/login',{replace:true});};
  // Keep the assessment journey focused; restore workspace navigation on results.
  const inAssessmentFlow=pathname.startsWith('/assess/');
  useLayoutEffect(()=>{window.scrollTo(0,0);setMenu(false);},[pathname]);
  useEffect(()=>{
    document.documentElement.classList.toggle('dark',theme==='dark');document.title=appConfig.branding.appName;
    const favicon=document.querySelector<HTMLLinkElement>('link[rel="icon"]');if(favicon)favicon.href=appConfig.branding.appFavicon;
    const meta=document.querySelector<HTMLMetaElement>('meta[name="description"]');if(meta)meta.content=appConfig.branding.appDescription;
    let thumbnail=document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
    if(!thumbnail){thumbnail=document.createElement('meta');thumbnail.setAttribute('property','og:image');document.head.appendChild(thumbnail);}
    thumbnail.content=appConfig.branding.appThumbnail;
  },[theme]);
  const last=records.find(r=>r.stage==='submitted');
  const released=records.some(r=>r.stage==='submitted'&&r.reviewStatus==='ready'&&!r.isDemo);
  const links=backendEnabled?(user?.role==='admin'?
    [{name:'Overview',to:'/',icon:Home},
     {name:'Admin dashboard',to:'/admin',icon:LayoutDashboard},
     {name:'Clients',to:'/admin/clients',icon:UserRound},
     {name:'Company teams',to:'/admin/organizations',icon:Building2},
     {name:'Initial Consultations',to:'/admin/consultations',icon:FileCheck2},
     {name:'Organization Maturity Insights',to:'/admin/maturity-insights',icon:ChartNoAxesCombined},
     {name:'Industry Performance Insights',to:'/admin/industry-benchmarks',icon:BarChart3},
     {name:'Question bank',to:'/admin/questions',icon:FileQuestion}]:
    (user?.organization?[{name:'Company workspace',to:'/company',icon:Building2},
      ...(user.organization.role==='company_admin'?[{name:'Organization Profile',to:'/organization-profile',icon:Building2},
        {name:'Company reports',to:'/my-assessments',icon:FileCheck2}]:[])]:
      [{name:'Overview',to:'/',icon:Home},
       {name:'New assessment',to:'/assess',icon:ClipboardCheck},
       {name:'Organization Profile',to:'/organization-profile',icon:Building2},
       ...(released?[{name:'My findings',to:'/my-findings',icon:FileCheck2}]:[])])) :[...currentLinks,...(user?.role==='admin'?[
      {name:'Initial Consultations',to:'/admin/consultations',icon:FileCheck2},
      {name:'Organization Maturity Insights',to:'/admin/maturity-insights',icon:ChartNoAxesCombined},
      {name:'Industry Performance Insights',to:'/admin/industry-benchmarks',icon:BarChart3}
    ]:[])].filter(link=>user?.role!=='admin'||link.to!=='/assess');
  const navTo=(to:string)=>['/findings','/process-map','/blueprint'].includes(to)&&last?`${to}/${last.id}`:to;
  return <div className="min-h-screen flex">
    {!inAssessmentFlow&&menu&&<button type="button" aria-label="Close navigation" onClick={()=>setMenu(false)} className="fixed inset-0 z-40 bg-black/50 lg:hidden"/>}
    {!inAssessmentFlow&&<aside className={`tsg-brand-sidebar fixed z-50 lg:sticky top-0 left-0 h-screen w-[264px] bg-navy-950 text-white flex flex-col transition-transform lg:translate-x-0 ${menu?'translate-x-0':'-translate-x-full'}`}>
      <div className="px-6 pt-7 pb-7 border-b border-white/10 flex items-center gap-3">
        <button type="button" onClick={()=>void goHome()} disabled={goingHome} aria-label="Go to workspace home and save assessment progress"
          className="flex min-w-0 items-center gap-3 text-left rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#85e0db] hover:opacity-90 disabled:opacity-60">
          <img src={appConfig.branding.appMark} alt="" className="tsg-brand-sidebar-mark w-12 h-12 shrink-0 rounded-xl bg-white/10 p-1.5 object-contain"/>
          <span><span className="block font-extrabold text-lg leading-5">{appConfig.branding.appShortName}<span className="tsg-brand-accent text-[#7ad8d9]"> Studio</span></span>
            <span className="block text-xs text-slate-300 mt-1 leading-snug">{appConfig.branding.appName}</span></span>
        </button>
        <button onClick={()=>setMenu(false)} className="ml-auto lg:hidden" aria-label="Close menu"><X/></button>
      </div>
      <div className="overflow-y-auto p-4 flex-1"><div className="px-3 pt-3 pb-3 text-[11px] uppercase tracking-widest font-semibold text-slate-400">Workspace</div>
        <nav className="space-y-1" aria-label="Main navigation">{links.filter(link=>user?.role!=='admin'||link.to!=='/').map(({name,to,icon:Icon})=><NavLink key={name} to={navTo(to)} end={backendEnabled&&to!=='/admin/consultations'} onClick={()=>setMenu(false)}
          className={({isActive})=>`flex items-center gap-3.5 px-4 py-3 text-sm font-semibold rounded-xl transition-colors ${isActive?'bg-[#225174] text-white':'text-slate-300 hover:bg-white/10 hover:text-white'}`}>
          <Icon size={19}/>{name}</NavLink>)}</nav>
        <div className="tsg-brand-sidebar-card p-4 mt-7 rounded-2xl bg-[#1a3650] border border-[#2e4a64]">
          <ShieldCheck className="text-[#85e0db] mb-3" size={25}/>
          <div className="font-semibold text-sm">Built for clarity</div><p className="text-xs text-slate-300 mt-2 leading-5">Focused assessment areas. Practical improvement priorities.</p>
          <button onClick={()=>{setMenu(false);navigate(backendEnabled&&user?.role==='admin'?'/admin':user?.organization?'/company':'/assess');}} className="text-[#8ce4e5] text-sm font-bold inline-flex items-center gap-1 mt-3">{backendEnabled&&user?.role==='admin'?'Open dashboard':user?.organization?'Open company workspace':'Start assessment'}<ChevronsRight size={17}/></button>
        </div>
      </div>
      <div className="p-5 border-t border-white/10">
        <div className="flex items-center gap-2 mb-3 text-slate-200"><UserRound size={17}/><span className="text-xs font-semibold">{user?.displayName} · {user?.role==='admin'?'Admin':'Client'}</span></div>
        <button type="button" onClick={()=>void logout()} className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"><LogOut size={16}/> Sign out</button>
        <div className="mt-3 text-xs text-slate-400">{appConfig.consultant.companyName}</div>
      </div>
    </aside>}
    <div className="min-w-0 flex-1 flex flex-col">
      <header className="h-[75px] shrink-0 flex items-center justify-between px-4 sm:px-8 bg-white/90 dark:bg-[#102237] backdrop-blur border-b border-slate-200 dark:border-slate-700/70 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">{!inAssessmentFlow&&<button className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700" aria-label="Open navigation" onClick={()=>setMenu(true)}><Menu size={24}/></button>}
          <button type="button" onClick={()=>void goHome()} disabled={goingHome} aria-label="Go to workspace home and save assessment progress"
            className="flex min-w-0 items-center gap-3 text-left rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 hover:opacity-80 disabled:opacity-60">
            <img src={appConfig.branding.appMark} alt="" className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl bg-navy-950 p-1 object-contain"/>
            <span className="min-w-0"><span className="block text-sm sm:text-base font-bold text-navy-900 dark:text-white truncate">{appConfig.branding.appName}</span>
              <span className="hidden sm:block text-xs muted">Practical assessment & business improvement</span></span>
          </button></div>
        <div className="flex items-center gap-2 sm:gap-3"><span className="hidden md:inline-flex tiny-badge">{user?.role==='admin'?'Admin workspace':'Client workspace'}</span>
          {appConfig.appearance.allowThemeToggle&&<button type="button" aria-label={theme==='light'?'Switch to dark mode':'Switch to light mode'} onClick={()=>setTheme(theme==='light'?'dark':'light')}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700">{theme==='light'?<Moon size={19}/>:<Sun size={19}/>}</button>}
          <button type="button" onClick={()=>void logout()} aria-label="Sign out" title="Sign out" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-600 px-2.5 sm:px-3 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold text-sm transition-colors"><LogOut size={18}/><span className="hidden sm:inline">Sign out</span></button></div>
      </header>
      {storageError&&<div role="alert" className="bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100 p-3 text-sm font-medium px-8">{storageError}</div>}
      <main className="w-full max-w-[1490px] mx-auto p-4 sm:p-7 lg:p-9 flex-1"><Outlet/></main>
      <footer className="py-4 px-6 sm:px-9 text-xs muted border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-between gap-2">
        <span>© {new Date().getFullYear()} {appConfig.consultant.companyName}</span><span>Guidance, not a certified audit or legal advice.</span></footer>
    </div>
  </div>;
}
