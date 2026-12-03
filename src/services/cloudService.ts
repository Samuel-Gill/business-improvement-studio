import {supabase} from './supabaseClient';
import {assessmentDomainDisplayLabel} from './assessmentDomainDisplay';
import type {AssessmentQuestion,AssessmentRecord,CompanyInfo,Recommendation} from '../types/assessment';
import {validateQuestionBank} from './assessmentService';
import {describeEdgeFunctionFailure} from './edgeFunctionErrors';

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
  // Consultant edits are stored separately from the immutable client submission.
  // RLS exposes them to TSG admins and only to owners of released findings.
  const revisions=new Map<string,{edits:Record<string,Partial<Recommendation>>;revision:number;remarks:string}>();
  for(let start=0;start<rows.length;start+=100){
    const ids=rows.slice(start,start+100).map(row=>(row.data as AssessmentRecord).id);
    // Read this small RLS-protected overlay as a row so existing assessment reads
    // remain compatible during rollout, even before the remarks column exists.
    const {data:blueprints,error:blueprintError}=await client().from('assessment_blueprint_edits')
      .select('*').in('assessment_id',ids);
    if(blueprintError)throw blueprintError;
    for(const item of blueprints||[])revisions.set(item.assessment_id,{
      edits:item.edits as Record<string,Partial<Recommendation>>,revision:item.revision as number,remarks:item.executive_summary_remarks as string||''});
  }
  return rows.map(row=>({...row.data as AssessmentRecord,
    recommendationEdits:revisions.get((row.data as AssessmentRecord).id)?.edits||{},
    recommendationRevision:revisions.get((row.data as AssessmentRecord).id)?.revision||0,
    executiveSummaryRemarks:revisions.get((row.data as AssessmentRecord).id)?.remarks||undefined,
    reviewStatus:row.review_status,
    emailStatus:row.delivery_status==='sent'?'sent':row.delivery_status==='failed'?'failed':'not_sent',
    deliveryId:row.delivery_id||undefined}));
}
/** Stores TSG consultant changes without modifying submitted answers or scores. */
export async function saveCloudBlueprintEdit(
  assessmentId:string,recommendationId:string,edit:Pick<Recommendation,'action'|'suggestedOwner'|'timeframe'|'status'>,
  expectedRevision:number):Promise<number>{
  const {data,error}=await client().rpc('save_assessment_blueprint_edit',{
    p_assessment_id:assessmentId,p_recommendation_id:recommendationId,p_edit:edit,p_expected_revision:expectedRevision
  });
  if(error)throw error;
  return data as number;
}

/** Save client-visible consultant remarks under the same revision lock as blueprint edits. */
export async function saveCloudExecutiveSummaryRemarks(assessmentId:string,remarks:string,expectedRevision:number):Promise<number>{
  const {data,error}=await client().rpc('save_assessment_executive_summary_remarks',{
    p_assessment_id:assessmentId,p_remarks:remarks,p_expected_revision:expectedRevision
  });
  if(error){
    if(error.code==='PGRST202')throw new Error('Executive Summary remarks are not enabled on this database yet. Apply the report remarks migration first.');
    throw new Error(error.message);
  }
  return data as number;
}

/** Fetch a current report snapshot. Never trust consultant fields from client-submitted JSON. */
export async function readCloudReportRecord(assessmentId:string):Promise<AssessmentRecord>{
  const {data:row,error:readError}=await client().from('assessments')
    .select('data,stage,review_status').eq('id',assessmentId).maybeSingle();
  if(readError||!row||row.stage!=='submitted')throw new Error('Submitted assessment not found.');
  const {data:revision,error:revisionError}=await client().from('assessment_blueprint_edits')
    .select('*').eq('assessment_id',assessmentId).maybeSingle();
  if(revisionError)throw new Error('Unable to read the latest consultant revisions.');
  return {...row.data as AssessmentRecord,stage:row.stage,reviewStatus:row.review_status,
    recommendationEdits:revision?.edits as Record<string,Partial<Recommendation>>||{},
    recommendationRevision:revision?.revision||0,executiveSummaryRemarks:revision?.executive_summary_remarks||''};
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
// Question banks can exceed Supabase's default 1,000-row response cap after multiple domain imports.
// Fetch stable, deterministic pages so new assessments and admin lists never silently omit questions.
const QUESTION_BANK_PAGE_SIZE=500;
export async function readCloudBank():Promise<AssessmentQuestion[]>{
  const bank:AssessmentQuestion[]=[];
  for(let start=0;;start+=QUESTION_BANK_PAGE_SIZE){
    const {data,error}=await client().from('question_bank').select('content')
      .eq('active',true).order('position',{ascending:true}).order('id',{ascending:true})
      .range(start,start+QUESTION_BANK_PAGE_SIZE-1);
    if(error)throw error;
    const page=data||[];
    bank.push(...page.map(row=>row.content as AssessmentQuestion));
    if(page.length<QUESTION_BANK_PAGE_SIZE)break;
  }
  if(!bank.length){
    const {data:{user}}=await client().auth.getUser();
    if(user){const {data:membership}=await client().from('organization_memberships').select('user_id').eq('user_id',user.id).maybeSingle();
      if(membership)return []; // Newly provisioned company members may have no assigned sections yet.
    }
    throw new Error('The published question bank is empty. Ask an administrator to load the initial migration.');
  }
  // Clients may receive a filtered question bank; conditional source questions in excluded domains are intentionally unavailable.
  const errors=validateQuestionBank(bank,true);
  if(errors.length)throw new Error(`The published question bank needs attention: ${errors.join('; ')}`);
  return bank;
}
export async function listCloudQuestions(){
  const rows:{id:string;content:AssessmentQuestion;position:number;active:boolean}[]=[];
  for(let start=0;;start+=QUESTION_BANK_PAGE_SIZE){
    const {data,error}=await client().from('question_bank').select('id,content,position,active')
      .order('position',{ascending:true}).order('id',{ascending:true})
      .range(start,start+QUESTION_BANK_PAGE_SIZE-1);
    if(error)throw error;
    const page=(data||[]) as {id:string;content:AssessmentQuestion;position:number;active:boolean}[];
    rows.push(...page);
    if(page.length<QUESTION_BANK_PAGE_SIZE)break;
  }
  return rows;
}
export async function saveCloudQuestion(question:AssessmentQuestion,position:number,active=true):Promise<void>{
  const {error}=await client().from('question_bank').update({content:question,active,position}).eq('id',question.id);
  if(error)throw error;
}
export type ClientProfile={id:string;email:string;display_name:string;first_name:string|null;last_name:string|null;username:string|null;role:string;created_at:string;is_active:boolean;industry:string;organizationName:string};
export async function listProfiles():Promise<ClientProfile[]>{
  const [profiles,organizations]=await Promise.all([
    client().from('profiles').select('id,email,display_name,first_name,last_name,username,role,created_at,is_active').order('created_at',{ascending:false}),
    client().from('organization_profiles').select('owner_id,data')
  ]);
  if(profiles.error)throw profiles.error;
  if(organizations.error)throw organizations.error;
  const companies=new Map<string,CompanyInfo>((organizations.data||[]).map((row:{owner_id:string;data:unknown}):[string,CompanyInfo]=>[row.owner_id,row.data as CompanyInfo]));
  return ((profiles.data||[]) as {id:string;email:string;display_name:string;first_name:string|null;last_name:string|null;username:string|null;role:string;created_at:string;is_active:boolean}[]).map(row=>({
    ...row,
    // New username accounts use an internal Supabase Auth identity, never a notification recipient.
    email:row.username?(companies.get(row.id)?.contactEmail||''):row.email,
    industry:companies.get(row.id)?.industry||'',
    organizationName:companies.get(row.id)?.organizationName||''
  }));
}
export async function createCloudClient(data:{firstName:string;lastName:string;username:string;password:string;organizationId?:string;organizationRole?:'company_admin'|'contributor'}):Promise<void>{
  const {data:result,error}=await client().functions.invoke('admin-manage-clients',{body:{action:'create',...data}});
  if(error||result?.error)throw new Error(await describeEdgeFunctionFailure(error,result,'Could not create client',{includeHttpStatus:false}));
}
/** A one-time temporary secret; do not store, log or place in any assessment data. */
export async function resetCloudClientPassword(clientId:string):Promise<string>{
  const {data,error}=await client().functions.invoke('admin-manage-clients',{
    body:{action:'reset-password',clientId}
  });
  if(error||data?.error||typeof data?.temporaryPassword!=='string')
    throw new Error(await describeEdgeFunctionFailure(error,data,'Could not reset the password'));
  return data.temporaryPassword;
}
/** The authenticated client replaces a temporary password with a private password. */
export async function completeClientPasswordReset(temporaryPassword:string,newPassword:string):Promise<void>{
  const {data,error}=await client().functions.invoke('admin-manage-clients',{
    body:{action:'complete-password-reset',temporaryPassword,newPassword}
  });
  if(error||data?.error||data?.changed!==true)
    throw new Error(await describeEdgeFunctionFailure(error,data,'Could not change your password'));
}

export async function changeCloudClientStatus(clientId:string,active:boolean):Promise<void>{
  const {data:result,error}=await client().functions.invoke('admin-manage-clients',{body:{action:'set-active',clientId,active}});
  if(error||result?.error)throw new Error(result?.error||error?.message||'Could not change client status');
}
/** Client-created PDFs are never authorized solely using an old cached report. */
export async function assertCloudReportAccess(assessmentId:string,audience:'admin'|'client'):Promise<{isAdmin:boolean;reviewStatus:string}>{
  const {data:{user},error:userError}=await client().auth.getUser();
  if(userError||!user)throw new Error('Please sign in before downloading a report.');
  const {data:profile,error:profileError}=await client().from('profiles')
    .select('role,is_active').eq('id',user.id).single();
  if(profileError||!profile||!profile.is_active)throw new Error('This account is inactive. Report downloads are disabled.');
  if(audience==='admin'&&profile.role!=='admin')throw new Error('Administrator report access required.');
  const {data:record,error:assessmentError}=await client().from('assessments')
    .select('owner_id,stage,review_status').eq('id',assessmentId).maybeSingle();
  if(assessmentError||!record)throw new Error('This assessment is not accessible to your account.');
  if(profile.role!=='admin'&&(record.owner_id!==user.id||record.stage!=='submitted'||record.review_status!=='ready'))
    throw new Error('The consultant has not released these findings.');
  return {isAdmin:profile.role==='admin',reviewStatus:record.review_status};
}

/** Legacy releases retain their original browser-generated client-PDF behavior. */
export async function hasConsultantReviewedReport(assessmentId:string):Promise<boolean>{
  const {data,error}=await client().from('reports').select('consultant_reviewed_pdf')
    .eq('assessment_id',assessmentId).maybeSingle();
  if(error)throw error;
  return data?.consultant_reviewed_pdf===true;
}

export async function getStoredReport(assessmentId:string):Promise<void>{
  const {data,error}=await client().functions.invoke('download-assessment-report',{body:{assessmentId}});
  if(error||!data)throw new Error(error?.message||'Stored report is unavailable');
  if(!(data instanceof Blob)||data.type!=='application/pdf'){
    // No unauthenticated direct storage URL is given to the browser.
    throw new Error((data as {error?:string})?.error||'Stored report is unavailable');
  }
  const url=URL.createObjectURL(data);
  const anchor=document.createElement('a');anchor.href=url;anchor.download=`TSG-assessment-${assessmentId}.pdf`;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

/** Organization details belong to an account and are reused for new assessments. */
export async function readOrganizationProfile():Promise<CompanyInfo|null>{
  // Administrators can read every client's organization profile through RLS.
  // Scope this lookup to the signed-in user: an unfiltered maybeSingle() fails
  // when two or more clients have profiles and breaks the entire app hydration.
  const {data:{user},error:authError}=await client().auth.getUser();
  if(authError||!user)throw new Error('Your session has expired. Please sign in again.');
  const {data:membership}=await client().from('organization_memberships').select('member_role').eq('user_id',user.id).maybeSingle();
  if(membership?.member_role==='contributor'){
    const {readTeamCompanyProfile}=await import('./companyTeams');
    return readTeamCompanyProfile();
  }
  const {data,error}=await client().from('organization_profiles')
    .select('data').eq('owner_id',user.id).maybeSingle();
  if(error)throw error;
  return data?.data as CompanyInfo||null;
}
export async function writeOrganizationProfile(info:CompanyInfo):Promise<void>{
  const {data:{user},error:authError}=await client().auth.getUser();
  if(authError||!user)throw new Error('Your session has expired. Please sign in again.');
  const {data:membership}=await client().from('organization_memberships').select('member_role').eq('user_id',user.id).maybeSingle();
  if(membership?.member_role==='contributor')throw new Error('Only the Company Administrator can edit the shared organization profile.');
  const {error}=await client().from('organization_profiles').upsert({owner_id:user.id,data:info,updated_at:new Date().toISOString()},{onConflict:'owner_id'});
  if(error)throw error;
  if(membership?.member_role==='company_admin'&&info.consent){
    const {recordCompanyAuthorization}=await import('./companyTeams');await recordCompanyAuthorization();
  }
}
/** Only an administrator can release or withdraw findings; checked again in the database RPC. */
export async function setCloudReviewStatus(assessmentId:string,ready:boolean):Promise<void>{
  const {error}=await client().rpc('set_assessment_review_status',{p_assessment_id:assessmentId,p_ready:ready});
  if(error)throw error;
}

/** Taxonomy and per-client scope are first-class, RLS-protected tables. */
/** Reusable Domain and Transformation/Change element options. RLS permits admin writes only. */
export async function readQuestionClassificationOptions():Promise<import('../types/assessment').QuestionClassificationOption[]>{
  const {data,error}=await client().from('question_classification_options')
    .select('kind,id,label,description,position').order('position');
  if(error)throw error;
  return (data||[]) as import('../types/assessment').QuestionClassificationOption[];
}
export async function insertQuestionClassificationOption(option:import('../types/assessment').QuestionClassificationOption):Promise<void>{
  const {error}=await client().from('question_classification_options').insert(option);
  if(error){
    if(error.code==='23505')throw new Error('An option with this name or ID already exists in this list.');
    throw error;
  }
}

/** Admin-managed Master Data objects. Existing Bank and assessment records do not depend on this list. */
export async function readMasterDataObjects():Promise<import('../types/assessment').MasterDataObjectOption[]>{
  const {data,error}=await client().from('master_data_objects')
    .select('id,domain_id,category_id,name,description').order('name');
  if(error)throw error;
  return (data||[]) as import('../types/assessment').MasterDataObjectOption[];
}
export async function insertMasterDataObject(object:import('../types/assessment').MasterDataObjectOption):Promise<void>{
  const {error}=await client().from('master_data_objects').insert(object);
  if(error){
    if(error.code==='23505')throw new Error('A Data Object with that name or ID already exists for this Master Data Area.');
    throw error;
  }
}

export async function readAssessmentDomains(){
  const {data,error}=await client().from('assessment_domains').select('id,label,description,position,active').order('position');
  if(error)throw error;
  // Keep the persisted label intact; rename HR in client-facing presentation only.
  return ((data||[]) as import('../types/assessment').AssessmentDomainOption[]).map(d=>({
    ...d,label:assessmentDomainDisplayLabel(d.id,d.label)
  }));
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
/** Retrieve the current live client configuration immediately before creating a new snapshot. */
export async function readClientAssessmentScope(userId:string,defaults:string[]):Promise<import('../types/assessment').AssessmentScope>{
  const {data,error}=await client().from('client_assessment_scopes').select('owner_id,domain_ids,question_limits,question_ids').eq('owner_id',userId).maybeSingle();
  if(error)throw error;
  return data ? data as import('../types/assessment').AssessmentScope : {owner_id:userId,domain_ids:defaults,question_limits:{},question_ids:{}};
}
export async function saveClientScope(userId:string,domainIds:string[],questionLimits:Record<string,number>={},questionIds:Record<string,string[]>={}){
  if(!domainIds.length)throw new Error('Choose at least one assessment area.');
  const {error}=await client().from('client_assessment_scopes').upsert({owner_id:userId,domain_ids:domainIds,question_limits:questionLimits,question_ids:questionIds},{onConflict:'owner_id'});
  if(error)throw error;
}
export async function listClientScopes(){
  const {data,error}=await client().from('client_assessment_scopes').select('owner_id,domain_ids,question_limits,question_ids,updated_at');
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

/** Permanently delete an archived custom area and its retired taxonomy rows.
 * The server checks admin rights and references atomically; assessment history is retained.
 */
export async function deleteCloudArchivedAssessmentDomain(domainId:string):Promise<{deletedQuestions:number;deletedDataObjects:number}>{
  const {data,error}=await client().rpc('delete_archived_assessment_domain',{p_domain_id:domainId});
  if(error)throw error;
  return data as {deletedQuestions:number;deletedDataObjects:number};
}

/** Branded Gmail notification delivery states, visible only to active administrators through RLS. */
export type CloudNotificationStatus={assessment_id:string;kind:'client_receipt'|'admin_submission'|'client_findings_ready';status:'pending'|'processing'|'sent'|'failed';attempts:number;last_error:string|null};
export async function listCloudNotifications():Promise<CloudNotificationStatus[]>{
  const {data,error}=await client().from('assessment_notifications')
    .select('assessment_id,kind,status,attempts,last_error').order('updated_at',{ascending:false}).limit(1000);
  if(error)throw error;
  return (data||[]) as CloudNotificationStatus[];
}
export async function dispatchCloudNotifications(assessmentId:string,action:'submission'|'release'):Promise<void>{
  const {data,error}=await client().functions.invoke('dispatch-assessment-notifications',{body:{assessmentId,action}});
  if(error||data?.accepted!==true){
    const detail=await describeEdgeFunctionFailure(error,data,'One or more notification emails could not be sent.');
    // This text belongs to a *previously deployed* dispatcher. The current
    // server source never requires a stored PDF to send a findings-ready email.
    // Vercel deployments do not deploy Supabase Edge Functions.
    if(/report PDF has not yet been saved/i.test(detail)){
      throw new Error('Supabase is running an older notification dispatcher that still requires a stored report PDF. Redeploy dispatch-assessment-notifications to your Supabase project (not Vercel), verify the dispatcher version, then retry this email.');
    }
    throw new Error(detail);
  }
}
