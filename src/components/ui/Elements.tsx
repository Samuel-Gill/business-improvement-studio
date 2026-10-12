import type {ReactNode} from 'react';
import {ArrowRight,ChevronRight,CheckCircle2,AlertTriangle,Info} from 'lucide-react';
export function PageHeading({eyebrow,title,description,action}: {eyebrow?:string;title:string;description?:string;action?:ReactNode}){
  return <div className="flex flex-wrap items-start justify-between gap-4 mb-7"><div className="max-w-3xl">
    {eyebrow&&<div className="eyebrow mb-2">{eyebrow}</div>}<h1 className="section-title leading-tight">{title}</h1>
    {description&&<p className="mt-2 muted leading-relaxed">{description}</p>}
  </div>{action}</div>;
}
export function ButtonLink({children,onClick,secondary=false,disabled=false}:{children:ReactNode;onClick:()=>void;secondary?:boolean;disabled?:boolean}){
  return <button type="button" disabled={disabled} onClick={onClick} className={secondary?'btn-secondary':'btn-primary'}>{children}<ArrowRight size={16}/></button>;
}
export function InfoBanner({children,tone='info'}:{children:ReactNode;tone?:'info'|'warning'|'success'}){
  const looks={info:'bg-[#eaf5ff] text-[#16426a] border-[#badcf4] dark:bg-[#193e5b] dark:border-[#35688b] dark:text-[#e0f2ff]',
    warning:'bg-amber-50 text-amber-950 border-amber-200 dark:bg-amber-950/30 dark:text-amber-100 dark:border-amber-800',
    success:'bg-emerald-50 text-emerald-950 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-100 dark:border-emerald-800'};
  const Icon=tone==='warning'?AlertTriangle:tone==='success'?CheckCircle2:Info;
  return <div className={`flex items-start gap-3 p-4 rounded-xl border text-sm leading-relaxed ${looks[tone]}`}><Icon size={19} className="mt-0.5 shrink-0"/>
    <div>{children}</div></div>;
}
export function StepTag({children}:{children:ReactNode}){return <span className="inline-flex gap-1 items-center text-sm font-semibold text-brand-700 dark:text-sky-300">{children}<ChevronRight size={14}/></span>;}
export function ValueEmpty({label='Not assessed'}:{label?:string}){return <span className="text-slate-500 dark:text-slate-400 italic">{label}</span>;}
export function PriorityBadge({priority}:{priority:string}){
  const p=priority.toLowerCase();const cls=p==='critical'?'text-rose-800 bg-rose-100 dark:bg-rose-950/50 dark:text-rose-200':
  p==='high'?'text-orange-900 bg-orange-100 dark:bg-orange-950/40 dark:text-orange-200':
  p==='medium'?'text-amber-900 bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200':
  'text-teal-900 bg-teal-100 dark:bg-teal-950/40 dark:text-teal-200';
  return <span className={`inline-flex items-center font-semibold text-xs rounded-full px-3 py-1 ${cls}`}>{priority}</span>;
}
