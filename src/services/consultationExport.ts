import {utils,writeFile,type WorkBook} from 'xlsx';
import {CONSULTATION_STATUS_LABELS,type ConsultationItem,type InitialConsultation} from '../types/consultation';

/** Export only persisted values, never form inputs or the currently filtered page. */
export function buildConsultationReviewWorkbook(record:InitialConsultation,items:ConsultationItem[]):WorkBook{
  const ordered=[...items].sort((a,b)=>a.position-b.position);
  if(ordered.length!==record.item_count||ordered.some((item,index)=>item.consultation_id!==record.id||item.position!==index+1)){
    throw new Error('The complete saved consultation could not be retrieved. Reload and try again.');
  }
  const book=utils.book_new();
  const summary=utils.aoa_to_sheet([
    ['TSG — Saved Initial Consultation Review',''],
    ['Confidentiality','Internal TSG consultant review — handle securely'],
    ['Consultation',record.title],['Client name',record.original_client_name],
    ['Username',record.original_username],['Organization',record.original_organization_name],
    ['Industry',record.industry],['Consultation date',record.consultation_date],
    ['Review status',CONSULTATION_STATUS_LABELS[record.status]],
    ['Questions imported',record.item_count],['With answers',record.answered_count],
    ['Reviewed',record.reviewed_count],['Scored',record.scored_count],
    ['Average rating (out of 5)',record.average_score===null?'Not scored':Number(record.average_score)],
    ['Consultant observations',record.observations],
    ['Source workbook',record.source_filename],['Source worksheet',record.source_worksheet],
    ['Imported at (ISO)',record.created_at],['Last saved at (ISO)',record.updated_at],
    ['Final review at (ISO)',record.reviewed_at??''],['Saved revision',record.revision],
    ['Note','Consultation ratings are separate from formal assessment maturity scores.']
  ]);
  summary['!cols']=[{wch:30},{wch:100}];
  utils.book_append_sheet(book,summary,'Summary');
  // SheetJS writes these scalar strings as text cells, not executable formulas.
  const questions=utils.aoa_to_sheet([
    ['Question #','Source row','Reference','Topic','Original question','Original client answer','Imported notes','Consultant remarks','Rating (1–5)','Review status','Reviewed at (ISO)','Last saved at (ISO)'],
    ...ordered.map(item=>[item.position,item.source_row,item.question_ref,item.topic,item.question_text,item.original_answer,item.imported_notes,item.consultant_remarks,item.consultant_score??'Not scored',item.review_status==='reviewed'?'Reviewed':'Pending review',item.reviewed_at??'',item.updated_at])
  ]);
  questions['!cols']=[{wch:13},{wch:12},{wch:16},{wch:22},{wch:65},{wch:65},{wch:45},{wch:65},{wch:16},{wch:20},{wch:28},{wch:28}];
  questions['!autofilter']={ref:questions['!ref']!};
  utils.book_append_sheet(book,questions,'Questions and review');
  return book;
}

export function consultationReviewFilename(record:InitialConsultation):string{
  const safe=(value:string)=>value.replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70);
  return `TSG-consultation-${safe(record.original_username)||'client'}-${safe(record.consultation_date)||'undated'}-${safe(record.id).slice(0,8)||'review'}.xlsx`;
}

export function downloadConsultationReview(record:InitialConsultation,items:ConsultationItem[]):void{
  writeFile(buildConsultationReviewWorkbook(record,items),consultationReviewFilename(record),{bookType:'xlsx',compression:true});
}
