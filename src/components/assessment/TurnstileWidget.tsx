import {useEffect,useRef} from 'react';
import {useStudioStore} from '../../store/useStudioStore';
interface TurnstileAPI {render:(el:HTMLElement,options:Record<string,unknown>)=>string;remove:(id:string)=>void;reset:(id:string)=>void}
declare global {interface Window {turnstile?:TurnstileAPI}}
const key=import.meta.env.VITE_TURNSTILE_SITE_KEY as string|undefined;
/** Includes explicit rendering and token validation server-side. A missing site key is NOT a fake success. */
export function TurnstileWidget({onToken}:{onToken:(token:string)=>void}){
  const ref=useRef<HTMLDivElement>(null),widgetId=useRef<string|null>(null);
  const theme=useStudioStore(s=>s.theme);
  useEffect(()=>{
    if(!key)return;
    let cancelled=false;
    const render=()=>{if(cancelled||!ref.current||widgetId.current||!window.turnstile)return;
      widgetId.current=window.turnstile.render(ref.current,{sitekey:key,theme,
        callback:(token:string)=>onToken(token), 'expired-callback':()=>onToken(''),'error-callback':()=>onToken('')});};
    if(window.turnstile)render();else{
      let script=document.querySelector<HTMLScriptElement>('script[data-bis-turnstile]');
      if(!script){script=document.createElement('script');script.dataset.bisTurnstile='yes';
        script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;document.head.append(script);}
      script.addEventListener('load',render);
    }
    return ()=>{cancelled=true;if(widgetId.current&&window.turnstile){window.turnstile.remove(widgetId.current);widgetId.current=null;}onToken('');};
  },[theme]); // parent token callback isn't a dependency: avoids re-mounting the challenge on each render
  if(!key)return <div role="status" className="rounded-xl p-4 border border-amber-300 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100 text-sm">Live email sending requires a Cloudflare Turnstile site key. Your completed assessment will still be saved locally, and the report remains downloadable where enabled.</div>;
  return <div><div ref={ref} aria-label="Security verification"/><p className="muted text-xs mt-2">Security verification protects this public email endpoint from misuse.</p></div>;
}
