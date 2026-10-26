import {BookOpen, ChevronDown} from 'lucide-react';
import {getAssessmentAreaDefinition} from '../../data/assessmentAreaDefinitions';

interface Props {
  domainId: string;
  domainLabel: string;
  className?: string;
}

/** Optional guidance; never gates answering, scope selection or question editing. */
export function AssessmentAreaExplanation({domainId,domainLabel,className=''}: Props){
  const definition=getAssessmentAreaDefinition(domainId);
  if(!definition)return null;
  return <details className={`group rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50/70 dark:bg-[#1c3a51]/60 ${className}`}>
    <summary className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-brand-700 dark:text-sky-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 [&::-webkit-details-marker]:hidden">
      <span className="flex min-w-0 items-center gap-2"><BookOpen size={17} aria-hidden="true" className="shrink-0"/>About {domainLabel}</span>
      <ChevronDown size={17} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180"/>
    </summary>
    <div className="px-4 pb-4 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      <p>{definition.overview}</p>
      <p>{definition.focus}</p>
    </div>
  </details>;
}
