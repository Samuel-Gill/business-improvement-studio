import {supabase} from './supabaseClient';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo} from '../types/assessment';
import {validateQuestionBank} from './assessmentService';

function client(){if(!supabase)throw new Error('Supabase is not configured');return supabase;}
export async function readCloudAssessments():Promise<AssessmentRecord[]>{
  // RLS returns only the signed-in user's records, or all records for administrators.
  const rows: {data:AssessmentRecord;delivery_status:string;delivery_id:string|null;review_status:'pending'|'ready'}[]=[];
  // The Data API defaults to a 1,000-row response limit; paginate the full admin inbox.
  for(let start=0;;start+=500){
    const {data,error}=await client().from('assessments').select('data,delivery_status,delivery_id,review_status')
      .order('updated_at',{ascending:false}).range(start,start+499);
    if(error)throw error;
    rows.push(...(data||[]) as typeof rows);
    if(!data||data.length<500)break;
  }
  return rows.map(row=>({...row.data as AssessmentRecord,
    reviewStatus:row.review_status,
    emailStatus:row.delivery_status==='sent'?'sent':row.delivery_status==='failed'?'failed':'not_sent',
    deliveryId:row.delivery_id||undefined}));
}
export async function writeCloudAssessment(record:AssessmentRecord,expectedOwnerId:string):Promise<void>{
  if(record.isDemo)return; // Never upload fabricated examples as real submissions.
  if(record.stage!=='draft')throw new Error('Submitted assessments cannot be changed through draft saving.');
  const {data:{user},error:authError}=await client().auth.getUser();
  if(authError||!user||user.id!==expectedOwnerId)throw new Error('Session changed. Sign in and retry before saving.');

  // Update a persisted draft BEFORE attempting to insert anything. PostgreSQL
  // executes BEFORE INSERT triggers for an UPSERT even if ON CONFLICT later
  // selects UPDATE. That caused legacy saved drafts to fail the *new-assessment*
  // scope validation after an admin changed/archived their assigned domains.
  // An UPDATE preserves the original assessment's frozen question snapshot.
  const {data:updated,error:updateError}=await client().from('assessments')
    .update({data:record,updated_at:record.updatedAt})
    .eq('id',record.id).eq('owner_id',user.id).eq('stage','draft')
    .select('id').maybeSingle();
  if(updateError)throw updateError;
  if(updated)return;

  // Only genuinely new drafts take the INSERT path, where Supabase's scope
  // guard checks current consultant assignments and published questions.
  // Do not try to recreate a previously submitted or inaccessible record.
  const {data:existing,error:lookupError}=await client().from('assessments')
    .select('stage').eq('id',record.id).eq('owner_id',user.id).maybeSingle();
  if(lookupError)throw lookupError;
  if(existing)throw new Error('This saved assessment is no longer an editable draft. Refresh Saved assessments before continuing.');
  const {error:insertError}=await client().from('assessments').insert({
    id:record.id,owner_id:user.id,stage:'draft',data:record,updated_at:record.updatedAt
  });
  if(insertError)throw insertError;
}
/** Finalize a persisted draft with an UPDATE (not an INSERT/UPSERT).
 * This respects the existing draft-only RLS policy and never recreates a draft.
 * A missing row is an error: do not mark it submitted in the client UI.
 */
export async function finalizeCloudAssessment(record:AssessmentRecord,expectedOwnerId:string):Promise<void>{
  if(record.isDemo||record.stage!=='submitted')throw new Error('Only a real completed assessment can be submitted.');
  const {data:{user},error:authError}=await client().auth.getUser();
  if(authError||!user||user.id!==expectedOwnerId)throw new Error('Your session changed. Sign in again and reopen your saved assessment.');
  const {data,error}=await client().from('assessments')
    .update({stage:'submitted',data:record,updated_at:record.updatedAt})
    .eq('id',record.id).eq('owner_id',user.id).eq('stage','draft')
    .select('id').maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('The saved draft was not found or can no longer be edited. Refresh Saved assessments and try again.');
}
export async function removeCloudAssessment(id:string):Promise<void>{
  const {error}=await client().from('assessments').delete().eq('id',id);
  if(error)throw error;
}
export async function readCloudBank():Promise<AssessmentQuestion[]>{
  const {data,error}=await client().from('question_bank').select('content').eq('active',true).order('position',{ascending:true});
  if(error)throw error;
  const bank=(data||[]).map(row=>row.content as AssessmentQuestion);
  if(!bank.length)throw new Error('The published question bank is empty. Ask an administrator to load the initial migration.');
  // Clients may receive a filtered question bank; conditional source questions in excluded domains are intentionally unavailable.
  const errors=validateQuestionBank(bank,true);
  if(errors.length)throw new Error(`The published question bank needs attention: ${errors.join('; ')}`);
  return bank;
}
export async function listCloudQuestions(){
  const {data,error}=await client().from('question_bank').select('id,content,position,active').order('position');
  if(error)throw error;
  return (data||[]) as {id:string;content:AssessmentQuestion;position:number;active:boolean}[];
}
export async function saveCloudQuestion(question:AssessmentQuestion,position:number,active=true):Promise<void>{
  const {error}=await client().from('question_bank').update({content:question,active,position}).eq('id',question.id);
  if(error)throw error;
}
export async function listProfiles(){
  const {data,error}=await client().from('profiles').select('id,email,display_name,role,created_at').order('created_at',{ascending:false});
  if(error)throw error;
  return data||[];
}
export async function getStoredReport(assessmentId:string):Promise<void>{
  const {data:reports,error}=await client().from('reports').select('storage_path').eq('assessment_id',assessmentId).order('created_at',{ascending:false}).limit(1);
  if(error)throw error;
  if(!reports?.length)throw new Error('No stored PDF yet. You can generate a report from the assessment results.');
  const {data,error:linkError}=await client().storage.from('assessment-reports').createSignedUrl(reports[0].storage_path,60);
  if(linkError||!data?.signedUrl)throw linkError||new Error('Cannot open stored report');
  window.location.assign(data.signedUrl);
}

/** Organization details belong to an account and are reused for new assessments. */
export async function readOrganizationProfile():Promise<CompanyInfo|null>{
  const {data,error}=await client().from('organization_profiles').select('data').maybeSingle();
  if(error)throw error;
  return data?.data as CompanyInfo||null;
}
export async function writeOrganizationProfile(info:CompanyInfo):Promise<void>{
  const {data:{user},error:authError}=await client().auth.getUser();
  if(authError||!user)throw new Error('Your session has expired. Please sign in again.');
  const {error}=await client().from('organization_profiles').upsert({owner_id:user.id,data:info,updated_at:new Date().toISOString()},{onConflict:'owner_id'});
  if(error)throw error;
}
/** Only an administrator can release or withdraw findings; checked again in the database RPC. */
export async function setCloudReviewStatus(assessmentId:string,ready:boolean):Promise<void>{
  const {error}=await client().rpc('set_assessment_review_status',{p_assessment_id:assessmentId,p_ready:ready});
  if(error)throw error;
}

/** Taxonomy and per-client scope are first-class, RLS-protected tables. */
export async function readAssessmentDomains(){
  const {data,error}=await client().from('assessment_domains').select('id,label,description,position,active').order('position');
  if(error)throw error;
  return data as import('../types/assessment').AssessmentDomainOption[];
}
export async function readProcessTypes(){
  const {data,error}=await client().from('process_types').select('id,name,description').order('name');
  if(error)throw error;
  return data as import('../types/assessment').ProcessTypeOption[];
}
export async function readProcessCatalog(){
  const {data,error}=await client().from('process_catalog').select('id,type_id,parent_id,name,description,example').order('name');
  if(error)throw error;
  return data as import('../types/assessment').ProcessOption[];
}
export async function readAssignedDomains(userId:string,defaults:string[]):Promise<string[]>{
  const {data,error}=await client().from('client_assessment_scopes').select('domain_ids').eq('owner_id',userId).maybeSingle();
  if(error)throw error;
  return data?.domain_ids||defaults;
}
export async function saveClientScope(userId:string,domainIds:string[]){
  if(!domainIds.length)throw new Error('Choose at least one assessment area.');
  const {error}=await client().from('client_assessment_scopes').upsert({owner_id:userId,domain_ids:domainIds},{onConflict:'owner_id'});
  if(error)throw error;
}
export async function listClientScopes(){
  const {data,error}=await client().from('client_assessment_scopes').select('owner_id,domain_ids,updated_at');
  if(error)throw error;
  return data as import('../types/assessment').AssessmentScope[];
}
export async function insertCloudQuestion(q:AssessmentQuestion,position:number,active=true){
  const {error}=await client().from('question_bank').insert({id:q.id,content:q,position,active});
  if(error)throw error;
}
export async function upsertAssessmentDomain(entry:import('../types/assessment').AssessmentDomainOption){
  const {error}=await client().from('assessment_domains').upsert(entry,{onConflict:'id'});
  if(error)throw error;
}
export async function upsertProcessType(entry:import('../types/assessment').ProcessTypeOption){
  const {error}=await client().from('process_types').upsert(entry,{onConflict:'id'});
  if(error)throw error;
}
export async function upsertProcess(entry:import('../types/assessment').ProcessOption){
  const {error}=await client().from('process_catalog').upsert(entry,{onConflict:'id'});
  if(error)throw error;
}

/** One admin-authorized database transaction archives/restores a custom assessment area.
 * Submitted records are immutable; the SQL migration enforces all domain invariants.
 */
export async function setCloudAssessmentDomainArchived(domainId:string,archive:boolean):Promise<void>{
  const {error}=await client().rpc('archive_custom_assessment_domain',{
    p_domain_id:domainId,p_restore:!archive
  });
  if(error)throw error;
}
