import {beforeEach,describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {OrganizationProfileRequired} from '../components/auth/OrganizationProfileRequired';

const state=vi.hoisted(()=>({
 role:'client' as 'client'|'admin',
 memberRole:'company_admin' as 'company_admin'|'contributor'|'none',
 hasProfile:false,
 error:''
}));
vi.mock('../auth/AuthProvider',()=>({useAuth:()=>({user:{role:state.role,organization:state.memberRole==='none'?undefined:{id:'org-test',role:state.memberRole}}})}));
vi.mock('../services/supabaseClient',()=>({backendEnabled:true}));
vi.mock('../store/useStudioStore',()=>({useStudioStore:(selector:(s:{organizationProfile:object|null;profileError:string})=>unknown)=>selector({organizationProfile:state.hasProfile?{organizationName:'Test organization'}:null,profileError:state.error})}));
vi.mock('react-router-dom',async(importOriginal)=>{
 const router=await importOriginal<typeof import('react-router-dom')>();
 return {...router,Navigate:({to}:{to:string})=><span data-redirect-to={to}/>,Outlet:()=><span>Company workspace accessible</span>};
});
const view=()=>renderToStaticMarkup(<MemoryRouter><OrganizationProfileRequired/></MemoryRouter>);
beforeEach(()=>{state.role='client';state.memberRole='company_admin';state.hasProfile=false;state.error='';});

describe('first-time organization profile routing',()=>{
 it('sends an unconfigured Company Administrator directly to organization setup',()=>{
  expect(view()).toContain('data-redirect-to="/organization-profile"');
 });
 it('allows the Company Administrator into the workspace after saving the profile',()=>{
  state.hasProfile=true;
  expect(view()).toContain('Company workspace accessible');
 });
 it('does not block Team Contributors on the shared organization profile',()=>{
  state.memberRole='contributor';
  expect(view()).toContain('Company workspace accessible');
 });
 it('preserves the existing standalone client profile requirement',()=>{
  state.memberRole='none';
  expect(view()).toContain('data-redirect-to="/organization-profile"');
 });
 it('does not send TSG administrators to the client profile',()=>{
  state.role='admin';state.memberRole='none';
  expect(view()).toContain('Company workspace accessible');
 });
 it('shows a loading error rather than looping on a profile read failure',()=>{
  state.error='Unable to load profile';
  expect(view()).toContain('Cannot verify your organization profile');
  expect(view()).not.toContain('data-redirect-to');
 });
});
