import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {ArrowRight,LockKeyhole} from 'lucide-react';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {createBusinessAssessment} from '../services/assessmentService';
import {organizationProfileSchema,organizationProfileDefaults,organizationProfileToCompany,type OrganizationProfileInput} from '../services/organizationProfile';
import {useStudioStore} from '../store/useStudioStore';
import {appConfig,currentRetentionNotice,shouldSendReportEmail,isPresentationMode} from '../config/appConfig';
import type {AssessmentType} from '../types/assessment';
import {backendEnabled} from '../services/supabaseClient';
import {useAuth} from '../auth/AuthProvider';
import {listCompanies} from '../services/companyTeams';
type FormInput=OrganizationProfileInput;
const industries=['Professional services','Retail & ecommerce','Manufacturing','Wholesale & distribution','Construction','Hospitality','Healthcare','Education','Technology','Financial services','Nonprofit','Other'];
export function CompanyInfoPage(){const navigate=useNavigate();const {user}=useAuth();const type:AssessmentType='detailed';
  const upsert=useStudioStore(s=>s.updateRecord),overrides=useStudioStore(s=>s.overrides);
  const profile=useStudioStore(s=>s.organizationProfile),saveProfile=useStudioStore(s=>s.saveOrganizationProfile),profileError=useStudioStore(s=>s.profileError);
  const existing=useStudioStore(s=>s.records).find(r=>!r.isDemo)?.company;
  const [notice,setNotice]=useState('');
  const {register,handleSubmit,reset,formState:{errors,isSubmitting}}=useForm<FormInput>({resolver:zodResolver(organizationProfileSchema),defaultValues:{assessmentType:type,consent:false}});
  useEffect(()=>{if(backendEnabled&&(profile||existing))reset(organizationProfileDefaults({...existing,...profile},type));},[profile,existing,reset,type]);
  useEffect(()=>{
    if(!backendEnabled||!user?.organization||user.organization.role!=='company_admin'||profile)return;
    let active=true;void listCompanies().then(orgs=>{const org=orgs.find(x=>x.id===user.organization!.id);
      if(active&&org)reset(organizationProfileDefaults({organizationName:org.name,industry:org.industry},type));
    }).catch(()=>{/* The form remains usable if the company lookup fails. */});
    return()=>{active=false;};
  },[user?.organization?.id,user?.organization?.role,profile,reset,type]);
  const onSubmit=async (raw:FormInput)=>{
    setNotice('');
    try{const company=organizationProfileToCompany(raw);
      if(!company.numberOfLocations)throw new Error('Please enter the number of locations.');
      if(backendEnabled){await saveProfile({...company,organizationSize:undefined});navigate(user?.organization?'/company':'/assess');return;}
      const record=createBusinessAssessment(company,overrides);await upsert(record);navigate(`/assess/questions/${record.id}`);
    }catch(e){setNotice(e instanceof Error?e.message:'Unable to save organization details. Please retry.');}
  };
  const field=(name:'organizationName'|'city'|'state'|'zipCode'|'website'|'firstName'|'lastName'|'contactEmail'|'businessPhone'|'mobilePhone',label:string,placeholder='',required=false,kind='text')=><div key={name}>
    <label className="field-label" htmlFor={`field-${name}`}>{label} {required&&<span className="text-rose-600">*</span>}</label>
    <input id={`field-${name}`} type={kind} placeholder={placeholder} className="input" {...register(name)}/>
    {(errors as Record<string,{message?:string}>)[name]?.message&&<p role="alert" className="text-rose-600 text-xs mt-1.5">{(errors as Record<string,{message?:string}>)[name].message}</p>}
  </div>;
  return <div className="mx-auto w-full min-w-0 max-w-[1030px]"><PageHeading eyebrow={backendEnabled?'ACCOUNT / ORGANIZATION':'STEP 02 / YOUR ORGANIZATION'} title={backendEnabled?'Organization Profile':'Tell us a little about your business'} description={backendEnabled?'Set up your organization once. You can update these details later from Organization Profile without repeating them for every assessment.':'This helps personalize the assessment. Required fields are marked with an asterisk; do not include sensitive employee or account details.'}/>
    {backendEnabled&&user?.organization?.role==='company_admin'&&!profile&&<InfoBanner>Welcome! Before you can submit your company's assessment to TSG, complete this Organization Profile, select the authorization checkbox, and save. Your team can complete its sections in the meantime.</InfoBanner>}
    {(notice||profileError)&&<InfoBanner tone="warning">{notice||profileError}</InfoBanner>}
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <div className="panel p-6 sm:p-8"><h2 className="font-bold text-lg mb-6 text-navy-900 dark:text-white">Organization details</h2>
        <div className="grid md:grid-cols-2 gap-5">{field('organizationName','Organization name','E.g. Samuel Labs',true)}
          <div><label className="field-label" htmlFor="industry">Industry <span className="text-rose-600">*</span></label><select className="input" id="industry" {...register('industry')} defaultValue=""><option value="" disabled>Select your industry</option>{industries.map(x=><option key={x}>{x}</option>)}</select>{errors.industry&&<p className="text-rose-600 text-xs mt-1.5">{errors.industry.message}</p>}</div>
          <div><label className="field-label" htmlFor="locations">No. of locations <span className="text-rose-600">*</span></label><input id="locations" type="number" min="1" required className="input" placeholder="E.g. 3" {...register('numberOfLocations',{setValueAs:v=>v===''?undefined:Number(v)})}/>{errors.numberOfLocations&&<p role="alert" className="text-rose-600 text-xs mt-1.5">{errors.numberOfLocations.message}</p>}</div>
          {field('city','City','E.g. Philadelphia')}{field('state','State / Province','E.g. PA')}{field('zipCode','ZIP / Postal code','E.g. 19103')}{field('website','Website','https://example.com')}
          <div><label className="field-label" htmlFor="ein">Employer Identification Number (EIN) <span className="muted font-normal">(optional)</span></label><input id="ein" type="text" inputMode="numeric" autoComplete="off" maxLength={10} className="input" placeholder="XX-XXXXXXX" {...register('ein')}/>{errors.ein&&<p role="alert" className="text-rose-600 text-xs mt-1.5">{errors.ein.message}</p>}<p className="muted text-xs mt-1.5">For U.S. organizations. Saved in your Organization Profile only; not included in assessment reports or email notifications.</p></div>
          <div><label className="field-label" htmlFor="revenue">Annual revenue range (optional)</label><select className="input" id="revenue" {...register('revenueRange')}><option value="">Prefer not to say</option>{['Under 250K','250K–1M','1M–5M','5M–25M','Above 25M'].map(x=><option key={x}>{x}</option>)}</select></div>
          <div><label className="field-label" htmlFor="years">Years in business (optional)</label><input type="number" min="0" max="300" id="years" className="input" {...register('yearsInBusiness',{setValueAs:v=>v===''?undefined:Number(v)})}/></div>
          <div><label className="field-label" htmlFor="employees">Number of employees (optional)</label><input type="number" min="0" id="employees" className="input" {...register('employees',{setValueAs:v=>v===''?undefined:Number(v)})}/></div>
        </div></div>
      <div className="panel p-6 sm:p-8"><h2 className="font-bold text-lg mb-6 text-navy-900 dark:text-white">Your contact information</h2>
        <div className="grid md:grid-cols-2 gap-5">{field('firstName','First name','E.g. Alex',true)}{field('lastName','Last name','E.g. Morgan',true)}{field('contactEmail','Contact email','you@company.com',true,'email')}{field('businessPhone','Business phone','E.g. (215) 555-0100',true,'tel')}{field('mobilePhone','Mobile phone','Optional',false,'tel')}
          <div><label className="field-label" htmlFor="reason">Reason for assessment (optional)</label><input className="input" id="reason" {...register('assessmentReason')} placeholder="E.g. Growth planning"/></div></div>
        <div className="mt-5"><label className="field-label" htmlFor="challenges">Main business challenges (optional)</label><textarea className="input min-h-28" rows={3} id="challenges" {...register('mainChallenges')} placeholder="Tell us what you would most like to improve..."/></div>
      </div>
      <div className="panel p-6"><div className="flex gap-3"><LockKeyhole className="shrink-0 text-brand-600 dark:text-sky-300" size={21}/><div>
        <h2 className="font-bold text-navy-900 dark:text-white">Consent & privacy</h2><p className="text-sm muted mt-2 leading-relaxed">{backendEnabled?'Organization details are saved to your secure account and reused for future assessments. TSG administrators can review submitted answers, and findings become available to you after approval.':' '+currentRetentionNotice}</p>
        <label className="flex items-start gap-3 mt-5 cursor-pointer text-sm font-medium"><input className="mt-1 w-5 h-5 accent-brand-600 shrink-0" type="checkbox" {...register('consent')}/><span>{backendEnabled?'I agree to securely store my organization profile and future assessments for TSG consultant review, including administrator report email delivery where configured.':isPresentationMode&&!shouldSendReportEmail?'I understand my information is stored in this browser, is not emailed or synchronized, and must not include confidential details.':`I understand and consent to my assessment data and report being processed and emailed to ${appConfig.consultant.companyName}.`} <span className="text-rose-600">*</span></span></label>
        {errors.consent&&<p role="alert" className="text-rose-600 text-sm mt-2">Please give consent before continuing.</p>}</div></div></div>
      <InfoBanner>{backendEnabled?'These organization details will be reused automatically for future assessments. Update them anytime from Organization Profile.':<>Business Assessment uses the full question set for your selected areas. Answers are saved automatically on this device.</>}</InfoBanner>
      <div className="flex flex-wrap justify-end gap-3">{(!backendEnabled||profile)&&<button type="button" onClick={()=>navigate(backendEnabled?'/':'/assess')} className="btn-secondary">Back</button>}<button type="submit" className="btn-primary" disabled={isSubmitting}>{backendEnabled?'Save organization profile':'Continue to assessment'}<ArrowRight size={18}/></button></div>
    </form>
  </div>;
}
