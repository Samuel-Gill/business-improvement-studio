import {supabase} from './supabaseClient';
import type {Answer,AssessmentQuestion,CompanyInfo} from '../types/assessment';

function db(){if(!supabase)throw new Error('Organization assessments require Supabase.');return supabase;}
function assert<T>(data:T|null,error:{message:string}|null):T{if(error)throw new Error(error.message);if(data===null)throw new Error('The requested record was not found.');return data;}
export type CompanyOrganization={id:string;name:string;industry:string;created_at:string};
export type CompanyMember={organization_id:string;user_id:string;member_role:'company_admin'|'contributor';created_at:string};
export type CompanyCycle={id:string;organization_id:string;title:string;status:'open'|'submitted';final_assessment_id:string|null;created_at:string;submitted_at:string|null};
export type CompanySection={id:string;cycle_id:string;owner_id:string;domain_id:string;status:'draft'|'submitted';question_snapshot:AssessmentQuestion[];answers:Record<string,Answer>;submitted_at:string|null;updated_at:string};
export async function listCompanies():Promise<CompanyOrganization[]>{const {data,error}=await db().from('client_organizations').select('id,name,industry,created_at').order('name');return assert(data,error)||[];}
export async function listCompanyMembers(organizationId?:string):Promise<CompanyMember[]>{let q=db().from('organization_memberships').select('organization_id,user_id,member_role,created_at');if(organizationId)q=q.eq('organization_id',organizationId);const {data,error}=await q;return assert(data,error)||[];}
export async function listCompanyCycles(organizationId?:string):Promise<CompanyCycle[]>{let q=db().from('organization_assessment_cycles').select('id,organization_id,title,status,final_assessment_id,created_at,submitted_at').order('created_at',{ascending:false});if(organizationId)q=q.eq('organization_id',organizationId);const {data,error}=await q;return assert(data,error)||[];}
export async function listCompanySections(cycleId?:string):Promise<CompanySection[]>{let q=db().from('organization_assessment_sections').select('id,cycle_id,owner_id,domain_id,status,question_snapshot,answers,submitted_at,updated_at').order('domain_id');if(cycleId)q=q.eq('cycle_id',cycleId);const {data,error}=await q;return assert(data,error)||[];}
export async function createCompany(name:string,industry:string){const {data,error}=await db().rpc('create_client_organization',{p_name:name,p_industry:industry});return assert(data as string,error);}
export async function addCompanyMember(organizationId:string,userId:string,role:CompanyMember['member_role']){const {error}=await db().rpc('add_organization_member',{p_organization:organizationId,p_user:userId,p_role:role});if(error)throw error;}
export async function createCompanyCycle(organizationId:string,title:string){const {data,error}=await db().rpc('create_organization_cycle',{p_organization:organizationId,p_title:title});return assert(data as string,error);}
export async function assignCompanySection(cycleId:string,userId:string,domainId:string,count?:number,questionIds?:string[]){const {data,error}=questionIds!==undefined
  ?await db().rpc('assign_organization_section_selected',{p_cycle:cycleId,p_user:userId,p_domain:domainId,p_question_ids:questionIds,p_question_count:count??null})
  :await db().rpc('assign_organization_section',{p_cycle:cycleId,p_user:userId,p_domain:domainId,p_question_count:count??null});return assert(data as string,error);}
export async function saveCompanySection(sectionId:string,answers:Record<string,Answer>,submit=false){const {error}=await db().rpc('save_organization_section',{p_section:sectionId,p_answers:answers,p_submit:submit});if(error)throw error;}
export async function finalizeCompanyCycle(cycleId:string){const {data,error}=await db().rpc('submit_organization_cycle',{p_cycle:cycleId});return assert(data as string,error);}
export async function readTeamCompanyProfile():Promise<CompanyInfo|null>{const {data,error}=await db().rpc('get_company_profile_summary');if(error)throw error;return (data||null) as CompanyInfo|null;}
export async function recordCompanyAuthorization(){const {error}=await db().rpc('record_organization_authorization',{p_notice_version:'organization-consent-v1'});if(error)throw error;}
export async function hasCompanyAuthorization(orgId:string){const {data,error}=await db().from('organization_authorizations').select('id').eq('organization_id',orgId).limit(1);if(error)throw error;return Boolean(data?.length);}

export type CompanyTeamPerson={user_id:string;display_name:string;member_role:'company_admin'|'contributor'};
export async function listCompanyDirectory(orgId:string):Promise<CompanyTeamPerson[]>{const {data,error}=await db().rpc('company_team_directory',{p_organization:orgId});if(error)throw error;return (data||[]) as CompanyTeamPerson[];}
