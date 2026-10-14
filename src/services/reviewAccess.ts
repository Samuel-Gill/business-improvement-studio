import type {AssessmentRecord} from '../types/assessment';
/** Server reviewStatus is read from an access-controlled database column, never from submitted JSON. */
export function mayViewFindings(record:AssessmentRecord|undefined,cloud:boolean,isAdmin:boolean):boolean{
  return Boolean(record&&record.stage==='submitted'&&(!cloud||isAdmin||record.reviewStatus==='ready'));
}
