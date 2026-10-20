import {z} from 'zod';
import {companySchema} from './assessmentService';
import type {AssessmentType,CompanyInfo} from '../types/assessment';

const phone = z.string().trim().max(35,'Use 35 characters or fewer').refine(
  value => /^[+\d\s().-]+$/.test(value) && (value.match(/\d/g)?.length??0)>=7,
  'Enter a valid phone number with at least 7 digits'
);

// The profile editor has stricter requirements than historical assessment
// snapshots. Existing records may have only the combined legacy fields.
export const organizationProfileSchema=companySchema.omit({
  contactPerson:true,contactPhone:true,countryState:true
}).extend({
  firstName:z.string().trim().min(1,'Enter your first name').max(70),
  lastName:z.string().trim().min(1,'Enter your last name').max(70),
  businessPhone:phone,
  mobilePhone:z.union([z.literal(''),phone]).optional(),
  city:z.string().trim().max(90).optional(),
  state:z.string().trim().max(90).optional(),
  zipCode:z.string().trim().max(20).optional(),
  ein:z.string().trim().refine(
    value => value==='' || /^(?:\d{9}|\d{2}-\d{7})$/.test(value),
    'Enter a 9-digit EIN in XX-XXXXXXX format, or leave blank'
  ).optional()
});

export type OrganizationProfileInput=z.input<typeof organizationProfileSchema>;

function legacyContactName(fullName:string){
  const tokens=fullName.trim().split(/\s+/).filter(Boolean);
  return {firstName:tokens[0]||'',lastName:tokens.slice(1).join(' ')};
}

function legacyLocation(location:string){
  const text=location.trim();
  const comma=text.lastIndexOf(',');
  if(comma<0)return {city:text,state:'',zipCode:''};
  const city=text.slice(0,comma).trim();
  const remainder=text.slice(comma+1).trim();
  // The legacy field was free-form, so parse a trailing postal code only
  // when an unambiguous US ZIP is present. Other locations remain editable.
  const match=remainder.match(/^(.+?)\s+(\d{5}(?:-\d{4})?)$/);
  return {city,state:match?match[1].trim():remainder,zipCode:match?match[2]:''};
}

/** Prefill the new editor without rewriting or deleting older saved profiles. */
export function organizationProfileDefaults(profile:Partial<CompanyInfo>,type:AssessmentType):OrganizationProfileInput{
  const person=legacyContactName(profile.contactPerson||'');
  const location=legacyLocation(profile.countryState||'');
  return {
    ...profile,
    organizationName:profile.organizationName||'',
    industry:profile.industry||'',
    contactEmail:profile.contactEmail||'',
    assessmentType:type,
    consent:profile.consent??false,
    firstName:profile.firstName||person.firstName,
    lastName:profile.lastName||person.lastName,
    businessPhone:profile.businessPhone||profile.contactPhone||'',
    mobilePhone:profile.mobilePhone||'',
    city:profile.city??location.city,
    state:profile.state??location.state,
    zipCode:profile.zipCode??location.zipCode,
    ein:profile.ein||''
  };
}

/** Preserve the old fields consumed by PDFs, emails and completed assessments. */
export function organizationProfileToCompany(input:OrganizationProfileInput):CompanyInfo{
  const values=organizationProfileSchema.parse(input);
  const city=values.city||'';
  const region=[values.state,values.zipCode].filter(Boolean).join(' ');
  const einDigits=values.ein?.replace(/\D/g,'')||'';
  return companySchema.parse({
    ...values,
    contactPerson:`${values.firstName} ${values.lastName}`,
    contactPhone:values.businessPhone,
    ein:einDigits?`${einDigits.slice(0,2)}-${einDigits.slice(2)}`:undefined,
    countryState:[city,region].filter(Boolean).join(', ')
  });
}
