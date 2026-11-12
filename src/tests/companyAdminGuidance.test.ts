import {describe,expect,it} from 'vitest';
import {companyAdminAlreadyAssigned,COMPANY_ADMIN_EXISTS_MESSAGE} from '../services/companyAdminGuidance';

describe('company administrator signup guidance',()=>{
  const members=[
    {organization_id:'company-a',member_role:'company_admin' as const},
    {organization_id:'company-b',member_role:'contributor' as const}
  ];
  it('blocks an additional administrator for a company with one',()=>{
    expect(companyAdminAlreadyAssigned('company-a','company_admin',members)).toBe(true);
  });
  it('still permits team contributors and admins of other companies',()=>{
    expect(companyAdminAlreadyAssigned('company-a','contributor',members)).toBe(false);
    expect(companyAdminAlreadyAssigned('company-b','company_admin',members)).toBe(false);
    expect(companyAdminAlreadyAssigned('','company_admin',members)).toBe(false);
  });
  it('explains the restriction and how to proceed in plain language',()=>{
    expect(COMPANY_ADMIN_EXISTS_MESSAGE).toContain('already has a Company Administrator');
    expect(COMPANY_ADMIN_EXISTS_MESSAGE).toContain('Team Contributor');
  });
});
