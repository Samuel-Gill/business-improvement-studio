import {supabase} from './supabaseClient';
import type {AssessmentRecord} from '../types/assessment';
import type {MaturityAssessment} from '../types/maturity';

type MaturityRow={id:string;owner_id:string;account_active:boolean;review_status:'pending'|'ready';data:AssessmentRecord};
/** Keyset pagination avoids Supabase's 1,000-row ceiling and unstable offset ordering. */
export async function collectMaturityPages(fetchPage:(after:string|null)=>Promise<MaturityRow[]>):Promise<MaturityAssessment[]>{
  const records:MaturityAssessment[]=[];let after:string|null=null;
  for(;;){
    const rows=await fetchPage(after);
    if(!rows.length)return records;
    for(const row of rows){
      if(after!==null&&row.id<=after)throw new Error('Maturity pagination did not advance. Refresh insights.');
      records.push({id:row.id,ownerId:row.owner_id,accountActive:row.account_active,record:{...row.data,id:row.id,stage:'submitted',reviewStatus:row.review_status}});
      after=row.id;
    }
  }
}
export async function readMaturityAssessments():Promise<MaturityAssessment[]>{
  if(!supabase)throw new Error('Organization Maturity Insights require Supabase. No demo data is used.');
  const client=supabase;
  return collectMaturityPages(async after=>{
    const {data,error}=await client.rpc('admin_maturity_assessments',{p_after:after,p_limit:250});
    if(error)throw error;return data||[];
  });
}
