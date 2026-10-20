import {describe,expect,it} from 'vitest';
import {organizationProfileDefaults,organizationProfileSchema,organizationProfileToCompany} from '../services/organizationProfile';

const legacy={
  organizationName:'Example Consulting',industry:'Professional services',assessmentType:'quick' as const,
  consent:true,contactPerson:'Darren F. DeVoue',contactEmail:'contact@example.org',
  contactPhone:'484-555-0198',countryState:'Philadelphia, PA 19103',numberOfLocations:2
};

describe('organization profile backwards compatibility',()=>{
  it('prefills separate fields from older combined fields',()=>{
    const form=organizationProfileDefaults(legacy,'quick');
    expect(form.firstName).toBe('Darren');
    expect(form.lastName).toBe('F. DeVoue');
    expect(form.businessPhone).toBe('484-555-0198');
    expect([form.city,form.state,form.zipCode]).toEqual(['Philadelphia','PA','19103']);
  });
  it('stores the new fields and retains legacy PDF/email fields',()=>{
    const form=organizationProfileDefaults(legacy,'quick');
    const company=organizationProfileToCompany({...form,mobilePhone:'484-555-0123'});
    expect(company.contactPerson).toBe('Darren F. DeVoue');
    expect(company.contactPhone).toBe('484-555-0198');
    expect(company.countryState).toBe('Philadelphia, PA 19103');
    expect([company.firstName,company.lastName,company.businessPhone,company.mobilePhone]).toEqual([
      'Darren','F. DeVoue','484-555-0198','484-555-0123'
    ]);
  });
  it('requires names and a valid business phone on new profile saves',()=>{
    const form=organizationProfileDefaults({...legacy,contactPhone:''},'quick');
    expect(organizationProfileSchema.safeParse(form).success).toBe(false);
    expect(organizationProfileSchema.safeParse({...form,businessPhone:'215-555-0101'}).success).toBe(true);
    expect(organizationProfileSchema.safeParse({...form,firstName:'' ,businessPhone:'215-555-0101'}).success).toBe(false);
    expect(organizationProfileSchema.safeParse({...form,lastName:'' ,businessPhone:'215-555-0101'}).success).toBe(false);
  });
  it('does not guess a postal code from an unstructured legacy location',()=>{
    const form=organizationProfileDefaults({...legacy,countryState:'Sample jurisdiction'},'quick');
    expect(form.city).toBe('Sample jurisdiction');
    expect(form.state).toBe('');
    expect(form.zipCode).toBe('');
  });
  it('accepts and normalizes an optional EIN without changing previous profiles',()=>{
    const form=organizationProfileDefaults(legacy,'quick');
    expect(form.ein).toBe('');
    expect(organizationProfileSchema.safeParse({...form,ein:''}).success).toBe(true);
    expect(organizationProfileSchema.safeParse({...form,ein:'12-3456789'}).success).toBe(true);
    expect(organizationProfileSchema.safeParse({...form,ein:'123456789'}).success).toBe(true);
    expect(organizationProfileSchema.safeParse({...form,ein:'123-456789'}).success).toBe(false);
    expect(organizationProfileSchema.safeParse({...form,ein:'12345678'}).success).toBe(false);
    const company=organizationProfileToCompany({...form,ein:'123456789'});
    expect(company.ein).toBe('12-3456789');
    expect(organizationProfileDefaults(company,'quick').ein).toBe('12-3456789');
  });
  it('keeps EIN out of generated assessment records and reports',async()=>{
    const {createAssessment}=await import('../services/assessmentService');
    const form=organizationProfileDefaults(legacy,'quick');
    const company=organizationProfileToCompany({...form,ein:'12-3456789'});
    const assessment=createAssessment(company,'quick');
    expect(assessment.company.ein).toBeUndefined();
    expect(JSON.stringify(assessment)).not.toContain('12-3456789');
  });
});
