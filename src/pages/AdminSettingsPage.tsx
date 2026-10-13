import {useNavigate} from 'react-router-dom';
import {AppWindow,Mail,FileText,ShieldCheck,Paintbrush,ExternalLink,Settings2} from 'lucide-react';
import {appConfig} from '../config/appConfig';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
const key=import.meta.env.VITE_TURNSTILE_SITE_KEY as string|undefined;
export function AdminSettingsPage(){const navigate=useNavigate();return <div className="space-y-6"><PageHeading eyebrow="ADMIN / CONFIGURATION" title="Application configuration" description="The public application configuration lives in one TypeScript file. Credentials are provided only to the serverless function as secret environment variables."/>
    <InfoBanner tone="warning">This screen displays configuration; it is not an authenticated settings editor. Editing <code>appConfig.ts</code> and redeploying is required for application-wide changes. Do not put the Resend API key or Turnstile secret in frontend code.</InfoBanner>
    <div className="grid lg:grid-cols-2 gap-4">{[
      {icon:Paintbrush,title:'Brand identity',rows:[['Application',appConfig.branding.appName],['Consultant',appConfig.consultant.companyName],['Logo',appConfig.branding.appLogo],['Favicon',appConfig.branding.appFavicon]]},
      {icon:Settings2,title:'Assessment options',rows:[['Quick assessment',appConfig.assessment.enableQuickAssessment?'Enabled':'Disabled'],['Detailed assessment',appConfig.assessment.enableDetailedAssessment?'Enabled':'Disabled'],['Save draft',appConfig.assessment.allowSaveDraft?'Enabled':'Disabled'],['Domain weighting','Equal (default)']]},
      {icon:FileText,title:'Report access',rows:[['Client PDF button',appConfig.reports.allowClientDownload?'Visible':'Hidden'],['Admin PDF button',appConfig.reports.allowAdminDownload?'Visible':'Hidden'],['Detailed responses',appConfig.reports.includeDetailedAnswers?'Included in admin PDF':'Excluded']]},
      {icon:Mail,title:'Email integration',rows:[['Provider','Resend (serverless)'],['Destination',appConfig.email.adminEmail],['Email sending',appConfig.reports.autoEmailAdmin?'Enabled after setup':'Disabled'],['Turnstile site key',key?'Configured in browser':'Missing: setup required']]}]
    .map(({icon:Icon,title,rows})=><div key={title} className="panel p-6"><h2 className="font-bold text-lg flex gap-2 items-center"><Icon size={20} className="text-brand-600 dark:text-sky-300"/>{title}</h2>
      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-700">{rows.map(([label,val])=><div key={label} className="flex flex-col sm:flex-row gap-1 sm:justify-between py-3 text-sm"><span className="muted">{label}</span><span className="font-semibold break-all sm:text-right">{val}</span></div>)}</div></div>)}</div>
    <div className="panel p-6 sm:p-8 space-y-5"><h2 className="font-bold text-xl flex gap-2 items-center"><ShieldCheck className="text-brand-600 dark:text-sky-300"/>Deployment checklist</h2>
      <ol className="list-decimal pl-6 space-y-3 text-sm leading-relaxed">
        <li>Edit <code>src/config/appConfig.ts</code> for your branding and the true administrator email.</li>
        <li>Verify a sending domain with Resend and set <code>EMAIL_FROM</code> and <code>RESEND_API_KEY</code> in Vercel Server Environment Variables.</li>
        <li>Create a Cloudflare Turnstile widget for the domain. Set the public <code>VITE_TURNSTILE_SITE_KEY</code> and server-only <code>TURNSTILE_SECRET_KEY</code>.</li>
        <li>Configure <code>ALLOWED_ORIGIN</code> for the production hostname, deploy on Vercel, then perform a real test with a consenting test company.</li>
        <li>Verify a real provider acceptance ID and attachment in the administrator's mailbox. Test failure and retry paths.</li>
      </ol><p className="muted text-sm">The email endpoint intentionally refuses submission until server credentials and anti-abuse verification are configured. Email delivery requires a deployed server function with valid credentials.</p>
      <div className="flex flex-wrap gap-3"><a className="btn-secondary" target="_blank" rel="noreferrer" href="https://resend.com/docs/send-with-attachments">Resend documentation<ExternalLink size={16}/></a>
        <a className="btn-secondary" target="_blank" rel="noreferrer" href="https://developers.cloudflare.com/turnstile/get-started/">Turnstile documentation<ExternalLink size={16}/></a><button className="btn-primary" onClick={()=>navigate('/admin')}>Admin workspace</button></div></div>
    <InfoBanner>Report downloads controlled only in the frontend are not confidentiality or authorization controls. For multi-device reports, secure authentication, encryption at rest and a managed storage backend are required.</InfoBanner>
  </div>;
}
