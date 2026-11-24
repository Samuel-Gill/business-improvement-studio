import {supabase} from './supabaseClient';
import type {ConsultationAuditEntry,ConsultationClient,ConsultationImportItem,ConsultationItem,ConsultationStatus,InitialConsultation} from '../types/consultation';
import type {ColumnMapping} from './consultationWorkbook';
function client(){if(!supabase)throw new Error('Initial Consultations require a configured Supabase account.');return supabase;}
export function studioError(error:unknown,fallback:string):string{
  return error&&typeof error==='object'&&'message' in error&&typeof error.message==='string'?error.message:fallback;
}
export async function findConsultationClients(username:string):Promise<ConsultationClient[]>{
  const {data,error}=await client().rpc('find_consultation_clients',{p_username:username.trim()});
  if(error)throw error;return data||[];
}
export async function listInitialConsultations():Promise<InitialConsultation[]>{
  const rows:InitialConsultation[]=[];
  for(let start=0;;start+=250){
    const {data,error}=await client().from('initial_consultations').select('*').order('created_at',{ascending:false}).order('id').range(start,start+249);
    if(error)throw error;rows.push(...data as InitialConsultation[]||[]);
    if(!data||data.length<250)return rows;
  }
}
export async function importInitialConsultation(input:{importId:string;client:ConsultationClient;title:string;date:string;filename:string;worksheet:string;headerRow:number;mapping:ColumnMapping;items:ConsultationImportItem[]}):Promise<string>{
  const {data,error}=await client().rpc('import_initial_consultation',{
    p_import_id:input.importId,p_client_id:input.client.id,p_username:input.client.username,p_title:input.title,
    p_consultation_date:input.date,p_filename:input.filename,p_worksheet:input.worksheet,
    p_header_row:input.headerRow,p_column_mapping:input.mapping,p_items:input.items
  });
  if(error)throw error;if(!data)throw new Error('The consultation import was not confirmed. Retry with the same import.');return data;
}
export async function readInitialConsultation(id:string){
  const {data,error}=await client().from('initial_consultations').select('*').eq('id',id).maybeSingle();
  if(error)throw error;if(!data)throw new Error('Consultation not found or administrator access unavailable.');
  const items:ConsultationItem[]=[];
  for(let start=0;;start+=250){
    const page=await client().from('initial_consultation_items').select('*').eq('consultation_id',id).order('position').range(start,start+249);
    if(page.error)throw page.error;items.push(...page.data as ConsultationItem[]||[]);
    if(!page.data||page.data.length<250)break;
  }
  return {consultation:data as InitialConsultation,items};
}
/** Read a complete saved review and reject a mixed revision if another admin edits it during pagination. */
export async function readSavedConsultationForExport(id:string){
  const snapshot=await readInitialConsultation(id);
  const {data,error}=await client().from('initial_consultations').select('revision').eq('id',id).maybeSingle();
  if(error)throw error;
  if(!data||data.revision!==snapshot.consultation.revision||snapshot.items.length!==snapshot.consultation.item_count){
    throw new Error('The saved consultation changed or could not be fully retrieved. Please try downloading again.');
  }
  return snapshot;
}
export async function readConsultationAudit(id:string):Promise<ConsultationAuditEntry[]>{
  const {data,error}=await client().from('initial_consultation_audit').select('*').eq('consultation_id',id).order('id',{ascending:false}).limit(50);
  if(error)throw error;return data as ConsultationAuditEntry[]||[];
}
export async function saveConsultationItem(item:ConsultationItem,remarks:string,score:number|null,reviewed:boolean):Promise<{item:ConsultationItem;consultation:InitialConsultation}>{
  const {data,error}=await client().rpc('save_consultation_item',{p_item_id:item.id,p_expected_revision:item.revision,p_remarks:remarks,p_score:score,p_reviewed:reviewed});
  if(error)throw error;return data;
}
export async function saveConsultationReview(record:InitialConsultation,observations:string,status:ConsultationStatus):Promise<InitialConsultation>{
  const {data,error}=await client().rpc('save_consultation_review',{p_consultation_id:record.id,p_expected_revision:record.revision,p_observations:observations,p_status:status});
  if(error)throw error;return data;
}

/** Permanently delete an entire consultation with its answers, consultant review and audit rows.
 * The database RPC enforces active-admin authorization and an optimistic revision check. */
export async function deleteInitialConsultation(id:string,expectedRevision:number):Promise<void>{
  const {data,error}=await client().rpc('delete_initial_consultation',{
    p_consultation_id:id,p_expected_revision:expectedRevision
  });
  if(error)throw error;
  if(data!==true)throw new Error('The deletion was not confirmed. Reload the consultation before trying again.');
}
