import {readCloudReportRecord} from './cloudService';
import {makePdf} from './pdfService';
import {supabase} from './supabaseClient';
import {describeEdgeFunctionFailure} from './edgeFunctionErrors';

/** Publish the client-facing PDF from the latest database state before release. */
export async function publishConsultantReport(assessmentId:string):Promise<void>{
  if(!supabase)throw new Error('Cloud report publishing requires Supabase.');
  // Fetch exactly one fresh database snapshot; don't reuse potentially stale
  // UI state or paginate the whole TSG assessment directory for each release.
  const record=await readCloudReportRecord(assessmentId);
  if(record.isDemo)throw new Error('Demo assessments cannot be released.');
  if(record.reviewStatus==='ready')throw new Error('Withdraw release before republishing this report.');
  const pdf=await makePdf(record,'client');
  const pdfBase64=pdf.output('datauristring').split(',')[1];
  if(pdfBase64.length>3_500_000)throw new Error('The reviewed PDF is too large to store.');
  const {data,error}=await supabase.functions.invoke('send-assessment-report',{
    body:{assessmentId,pdfBase64,publishRevision:record.recommendationRevision||0}
  });
  if(error||data?.accepted!==true||data?.consultantReviewed!==true)throw new Error(
    await describeEdgeFunctionFailure(error,data,'The reviewed PDF could not be stored; findings were not released.'));
}
