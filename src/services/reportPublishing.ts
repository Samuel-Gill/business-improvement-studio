import type {AssessmentRecord,Recommendation} from '../types/assessment';
import {makePdf} from './pdfService';
import {supabase} from './supabaseClient';
import {describeEdgeFunctionFailure} from './edgeFunctionErrors';

/** Publish the client-facing PDF from the latest database state before release. */
export async function publishConsultantReport(assessmentId:string):Promise<void>{
  if(!supabase)throw new Error('Cloud report publishing requires Supabase.');
  // Fetch exactly one fresh database snapshot; don't reuse potentially stale
  // UI state or paginate the whole TSG assessment directory for each release.
  const {data:row,error:readError}=await supabase.from('assessments')
    .select('data,stage,review_status').eq('id',assessmentId).maybeSingle();
  if(readError||!row||row.stage!=='submitted')throw new Error('Submitted assessment not found.');
  const {data:revision,error:revisionError}=await supabase.from('assessment_blueprint_edits')
    .select('edits,revision').eq('assessment_id',assessmentId).maybeSingle();
  if(revisionError)throw new Error('Unable to read the latest consultant revisions.');
  const record:AssessmentRecord={...row.data as AssessmentRecord,
    reviewStatus:row.review_status,
    recommendationEdits:revision?.edits as Record<string,Partial<Recommendation>>||{},
    recommendationRevision:revision?.revision||0};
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
