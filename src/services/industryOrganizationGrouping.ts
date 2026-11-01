import type {MaturityAssessment} from '../types/maturity';
/**
 * On the Industry Insights page alone, a client company is one peer, regardless
 * of the number of linked employee logins. Do NOT rewrite saved assessments.
 * Unlinked historical accounts retain their existing identity.
 */
export function groupIndustryOwners(
  records:MaturityAssessment[],
  memberships:{user_id:string;organization_id:string}[],
  organizations:{id:string;name:string}[]
):MaturityAssessment[]{
  const membership=new Map<string,string>();
  for(const m of memberships)membership.set(m.user_id,m.organization_id);
  const names=new Map(organizations.map(org=>[org.id,org.name]));
  return records.map(record=>{
    const organizationId=membership.get(record.ownerId);
    if(!organizationId)return record;
    return {...record,ownerId:`organization:${organizationId}`,
      record:{...record.record,company:{...record.record.company,
        organizationName:names.get(organizationId)||record.record.company.organizationName}}};
  });
}
