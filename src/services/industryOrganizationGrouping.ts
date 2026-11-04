import {supabase} from './supabaseClient';
import {readMaturityAssessments} from './maturityService';
import type {MaturityAssessment} from '../types/maturity';

/**
 * Normalize an assessment owner to a stable organization identity for analytics.
 * Never rewrite assessment rows or infer membership from similar company names.
 * Unlinked legacy/standalone accounts retain their individual identities.
 */
export function groupIndustryOwners(
  records:MaturityAssessment[],
  memberships:{user_id:string;organization_id:string}[],
  organizations:{id:string;name:string;industry?:string}[]
):MaturityAssessment[]{
  const membership=new Map(memberships.map(row=>[row.user_id,row.organization_id]));
  const companies=new Map(organizations.map(org=>[org.id,org]));
  return records.map(record=>{
    const organizationId=membership.get(record.ownerId);
    if(!organizationId)return record;
    const company=companies.get(organizationId);
    // An unknown company is an integrity error, not a reason to count its members separately.
    if(!company)throw new Error('An assessment account is linked to an unavailable organization. Refresh insights or contact the administrator.');
    return {...record,ownerId:`organization:${organizationId}`,
      record:{...record.record,company:{...record.record.company,
        organizationName:company.name,
        industry:company.industry??record.record.company.industry}}};
  });
}

/**
 * The API's default 1,000-row response cap must not silently omit a member,
 * as that could count one company as multiple independent peers.
 */
async function readAllMemberships():Promise<{user_id:string;organization_id:string}[]>{
  if(!supabase)throw new Error('Secure Supabase access is required.');
  const rows:{user_id:string;organization_id:string}[]=[];
  let after:string|null=null;
  for(;;){
    let query=supabase.from('organization_memberships').select('user_id,organization_id').order('user_id').limit(500);
    if(after)query=query.gt('user_id',after);
    const {data,error}=await query;
    if(error)throw new Error('Could not verify company memberships for organization-level analytics.');
    if(!data?.length)return rows;
    if(after&&data[0].user_id<=after)throw new Error('Organization membership pagination did not advance.');
    rows.push(...data);
    after=data[data.length-1].user_id;
    if(data.length<500)return rows;
  }
}
async function readAllOrganizations():Promise<{id:string;name:string;industry:string}[]>{
  if(!supabase)throw new Error('Secure Supabase access is required.');
  const rows:{id:string;name:string;industry:string}[]=[];
  let after:string|null=null;
  for(;;){
    let query=supabase.from('client_organizations').select('id,name,industry').order('id').limit(500);
    if(after)query=query.gt('id',after);
    const {data,error}=await query;
    if(error)throw new Error('Could not verify organizations for organization-level analytics.');
    if(!data?.length)return rows;
    if(after&&data[0].id<=after)throw new Error('Organization pagination did not advance.');
    rows.push(...data);
    after=data[data.length-1].id;
    if(data.length<500)return rows;
  }
}

/** Shared security-checked source for Industry and Organization Maturity Insights. */
export async function readOrganizationGroupedMaturityAssessments():Promise<MaturityAssessment[]>{
  if(!supabase)throw new Error('Secure Supabase access is required for organization insights.');
  const [snapshots,members,companies]=await Promise.all([
    readMaturityAssessments(),readAllMemberships(),readAllOrganizations()
  ]);
  // Fail closed: falling back to user IDs would inflate organization peer counts.
  return groupIndustryOwners(snapshots,members,companies);
}
