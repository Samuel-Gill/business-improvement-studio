import {appConfig} from '../config/appConfig';
import {supabase,backendEnabled} from './supabaseClient';
import type {AssessmentRecord} from '../types/assessment';
import {DOMAIN_LABELS} from '../types/assessment';
import {analyzeAssessment} from './scoringService';
import {getRecommendations} from './recommendationService';
import {makePdf} from './pdfService';
import {describeEdgeFunctionFailure} from './edgeFunctionErrors';
export class DeliveryError extends Error{}
export async function emailAssessmentToAdmin(record:AssessmentRecord,turnstileToken:string):Promise<string>{
  if(!backendEnabled && !turnstileToken)throw new DeliveryError('Complete the security verification to send the report.');
  if(supabase){
    // These operations are intentionally independent: a PDF storage problem
    // must not suppress confirmation of a successfully submitted assessment.
    let reportFailure='';
    try{
      const report=await makePdf(record,'admin');
      const base64=report.output('datauristring').split(',')[1];
      if(base64.length>3_500_000)throw new Error('PDF is too large to store');
      const {data,error}=await supabase.functions.invoke('send-assessment-report',{
        body:{assessmentId:record.id,pdfBase64:base64}
      });
      if(error||!data?.accepted||!data?.id)throw new Error(await describeEdgeFunctionFailure(error,data,'Private report storage failed'));
    }catch(error){reportFailure=error instanceof Error?error.message:'Could not save the report PDF';}
    const notification=await supabase.functions.invoke('dispatch-assessment-notifications',{
      body:{assessmentId:record.id,action:'submission'}
    });
    if(notification.error||notification.data?.accepted!==true){
      const notificationFailure=await describeEdgeFunctionFailure(notification.error,notification.data,
        'One or more confirmation emails could not be sent. An administrator can retry.');
      throw new DeliveryError([reportFailure&&`Private report PDF: ${reportFailure}`,notificationFailure]
        .filter(Boolean).join(' · '));
    }
    if(reportFailure)throw new DeliveryError(`Confirmation emails were accepted, but the report PDF could not be stored: ${reportFailure}. Contact TSG before releasing findings.`);
    return `gmail-${record.id}`;
  }
  // The original demo/local mode still supports the legacy Turnstile + Resend endpoint.
  const report=await makePdf(record,'admin');
  const base64=report.output('datauristring').split(',')[1];
  if(base64.length>3_500_000)throw new DeliveryError('PDF is too large for local email delivery.');
  const score=analyzeAssessment(record),recommendations=getRecommendations(record);
  let response:Response;
  try{
    response=await fetch(appConfig.email.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({submissionId:record.id,token:turnstileToken,organizationName:record.company.organizationName,
        contactPerson:record.company.contactPerson,contactEmail:record.company.contactEmail,industry:record.company.industry,
        assessmentType:record.type==='quick'?'Quick':'Detailed',submittedAt:record.submittedAt||new Date().toISOString(),
        overallScore:score.overall,completion:score.completion,
        domainScores:score.domains.map(d=>({name:DOMAIN_LABELS[d.domain]||d.domain,score:d.score})),
        topImprovements:recommendations.slice(0,3).map(r=>r.action),pdfBase64:base64,assessmentJsonBase64:encodeBase64(JSON.stringify(record)),consent:record.company.consent})});
  }catch{throw new DeliveryError('Connection failed. Your report is saved in this browser and can be sent again.');}
  const data=await response.json().catch(()=>({error:'Unexpected server response'})) as {id?:string;accepted?:boolean;error?:string};
  if(!response.ok||!data.accepted||!data.id)throw new DeliveryError(data.error||'The provider has not confirmed acceptance. Retry sending.');
  return data.id;
}

function encodeBase64(text:string):string{
  const bytes=new TextEncoder().encode(text);let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
