/** Friendly, client-facing explanation of the company admin uniqueness rule. */
export const COMPANY_ADMIN_EXISTS_MESSAGE =
  'This company already has a Company Administrator. Each company can have only one. Choose Team Contributor for this person, or select a different company.';

/** A UI guard only. The database unique index and Edge Function remain authoritative. */
export function companyAdminAlreadyAssigned(
  organizationId:string,
  role:'company_admin'|'contributor',
  members:ReadonlyArray<{organization_id:string;member_role:'company_admin'|'contributor'}>
):boolean{
  return Boolean(organizationId) && role==='company_admin' && members.some(member=>
    member.organization_id===organizationId && member.member_role==='company_admin'
  );
}
