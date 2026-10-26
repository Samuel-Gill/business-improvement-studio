import type {AssessmentQuestion,ProcessOption} from '../types/assessment';

interface BankRow {content:AssessmentQuestion;active:boolean;}

/**
 * An assessment domain does not own the legacy global process catalog. Build
 * editor choices from active question relationships instead, so e.g. HR, Legal
 * and OCM imports do not populate Technical's Business Process dropdown.
 * An existing selection is retained for edits, including retired questions.
 * Advanced shared-catalog access is explicit rather than the default.
 */
export function getEditorProcessOptions(
  rows:BankRow[],processes:ProcessOption[],domain:string,
  element:string|undefined,currentId:string|undefined,includeShared=false
):ProcessOption[]{
  const eligibleIds=new Set(rows.filter(row=>row.active&&row.content.domain===domain&&
    (!element||row.content.domainElementId===element))
    .map(row=>row.content.processCategoryId).filter((id):id is string=>!!id));
  if(currentId)eligibleIds.add(currentId);
  return processes.filter(process=>!process.parent_id&&(includeShared||eligibleIds.has(process.id)))
    .sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}

/** The legacy type relationship is still required to create new catalog rows. */
export function defaultProcessType(domain:string,element?:string){
  if(element==='integration'||element==='master-data'&&['sales-distribution','materials-management'].includes(domain))return 'support';
  if(['sales-distribution','materials-management','operations'].includes(domain))return 'operational';
  if(['legal','ocm'].includes(domain))return 'management';
  return 'support';
}
