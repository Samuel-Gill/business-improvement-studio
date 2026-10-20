export type ConsultationStatus='imported'|'in_review'|'reviewed';
export interface ConsultationClient {
  id:string; username:string; display_name:string; organization_name:string; industry:string; is_active:boolean;
}
export interface ConsultationImportItem {
  source_row:number; question_ref:string; question_text:string; original_answer:string; topic:string; imported_notes:string;
}
export interface InitialConsultation {
  id:string; client_user_id:string; original_username:string; original_client_name:string;
  original_organization_name:string; industry:string; title:string; consultation_date:string;
  source_filename:string; source_worksheet:string; header_row:number; column_mapping:Record<string,number>;
  status:ConsultationStatus; observations:string; created_by:string; created_at:string; updated_at:string;
  reviewed_by:string|null; reviewed_at:string|null; revision:number;
  item_count:number; answered_count:number; reviewed_count:number; scored_count:number; average_score:number|null;
}
export interface ConsultationItem extends ConsultationImportItem {
  id:string; consultation_id:string; position:number; consultant_remarks:string; consultant_score:number|null;
  review_status:'pending'|'reviewed'; reviewed_by:string|null; reviewed_at:string|null; revision:number; updated_at:string;
}
export interface ConsultationAuditEntry {
  id:number; consultation_id:string; item_id:string|null; actor_id:string; changed_at:string;
  action:string; before_values:Record<string,unknown>|null; after_values:Record<string,unknown>;
}
export const CONSULTATION_STATUS_LABELS:Record<ConsultationStatus,string>={imported:'Imported',in_review:'In Review',reviewed:'Reviewed'};
