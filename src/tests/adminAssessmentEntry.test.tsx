import {beforeEach,describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {ClientAssessmentEntry} from '../components/auth/ClientAssessmentEntry';
import {ConsultantOverviewPage} from '../pages/ConsultantOverviewPage';
import {AdminDashboardPage} from '../pages/AdminDashboardPage';
import {useStudioStore} from '../store/useStudioStore';

const auth=vi.hoisted(()=>({role:'admin' as 'admin'|'client'}));
vi.mock('../auth/AuthProvider',()=>({useAuth:()=>({user:{id:'test-user',role:auth.role,displayName:'Test User'},signOut:async()=>{}})}));
vi.mock('../services/supabaseClient',()=>({backendEnabled:true,supabase:null}));
// Mock the navigation component to verify its destination without mounting a browser router.
vi.mock('react-router-dom',async(importOriginal)=>{
  const router=await importOriginal<typeof import('react-router-dom')>();
  return {...router,Navigate:({to}:{to:string})=><span data-redirect-to={to}/>};
});
vi.mock('../store/useStudioStore',async()=>{
  const original=await vi.importActual<typeof import('../store/useStudioStore')>('../store/useStudioStore');
  const hook=Object.assign((selector?:(state:ReturnType<typeof original.useStudioStore.getState>)=>unknown)=>selector?selector(original.useStudioStore.getState()):original.useStudioStore.getState(),original.useStudioStore);
  return {useStudioStore:hook};
});
const render=(element:React.ReactNode)=>renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>);
beforeEach(()=>{auth.role='admin';useStudioStore.setState({records:[],assignedDomains:[],domains:[],organizationProfile:null});});

describe('admin and client assessment entry points',()=>{
  it('hides the new assessment action from the cloud administrator assessment overview',()=>{
    const html=render(<ConsultantOverviewPage/>);
    expect(html).toContain('All client assessments');
    expect(html).not.toContain('New assessment</button>');
    expect(html).toContain('Assessment records');
  });
  it('keeps the new assessment action for clients',()=>{
    auth.role='client';
    expect(render(<ConsultantOverviewPage/>)).toContain('New assessment</button>');
  });
  it('guards the landing route for admin, leaving client landing intact',()=>{
    expect(render(<ClientAssessmentEntry>Client landing</ClientAssessmentEntry>)).toContain('data-redirect-to="/admin"');
    auth.role='client';
    expect(render(<ClientAssessmentEntry>Client landing</ClientAssessmentEntry>)).toContain('Client landing');
  });
  it('does not offer creating an assessment in the legacy local admin view',()=>{
    expect(render(<AdminDashboardPage/>)).not.toContain('New assessment</button>');
  });
  it('redirects admins away from the assessment creation and organization profile screens',()=>{
    expect(render(<ClientAssessmentEntry>Client setup</ClientAssessmentEntry>)).toContain('data-redirect-to="/admin"');
    auth.role='client';
    expect(render(<ClientAssessmentEntry>Client setup</ClientAssessmentEntry>)).toContain('Client setup');
  });
});
