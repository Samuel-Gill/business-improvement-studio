import {lazy,Suspense,StrictMode,useEffect,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,Navigate,Outlet} from 'react-router-dom';
import {AppLayout} from './components/layout/AppLayout';
import {AuthProvider} from './auth/AuthProvider';
import {RequireAuth} from './components/auth/RequireAuth';
import {ClientAssessmentEntry} from './components/auth/ClientAssessmentEntry';
import {LoginPage} from './pages/LoginPage';
import {ChangeTemporaryPasswordPage} from './pages/ChangeTemporaryPasswordPage';
import {LandingPage} from './pages/LandingPage';
import {AssessmentSelectionPage} from './pages/AssessmentSelectionPage';
import {CompanyInfoPage} from './pages/CompanyInfoPage';
import {MyFindingsPage} from './pages/MyFindingsPage';
import {AssessmentPage} from './pages/AssessmentPage';
import {ReviewPage} from './pages/ReviewPage';
import {ResultsPage} from './pages/ResultsPage';
import {ClientSummaryPage} from './pages/ClientSummaryPage';
import {AdminDashboardPage} from './pages/AdminDashboardPage';
import {ConsultantOverviewPage} from './pages/ConsultantOverviewPage';
import {isPresentationMode} from './config/appConfig';
import {FindingsPage} from './pages/FindingsPage';
import {ProcessMapPage} from './pages/ProcessMapPage';
import {BlueprintPage} from './pages/BlueprintPage';
import {QuestionBankPage} from './pages/QuestionBankPage';
import {AdminSettingsPage} from './pages/AdminSettingsPage';
import {CloudQuestionBankPage} from './pages/CloudQuestionBankPage';
import {ClientDirectoryPage} from './pages/ClientDirectoryPage';
import {CompanyAdministrationPage} from './pages/CompanyAdministrationPage';
import {CompanyWorkspacePage,CompanySectionPage} from './pages/CompanyWorkspacePage';
import {backendEnabled} from './services/supabaseClient';
import {useAuth} from './auth/AuthProvider';
import {useStudioStore} from './store/useStudioStore';
import {assessmentQuestions} from './data/assessmentQuestions';
import {validateQuestionBank} from './services/assessmentService';
import './index.css';
const InitialConsultationsPage=lazy(()=>import('./pages/InitialConsultationsPage').then(module=>({default:module.InitialConsultationsPage})));
const InitialConsultationDetailPage=lazy(()=>import('./pages/InitialConsultationDetailPage').then(module=>({default:module.InitialConsultationDetailPage})));
const OrganizationMaturityInsightsPage=lazy(()=>import('./pages/OrganizationMaturityInsightsPage').then(module=>({default:module.OrganizationMaturityInsightsPage})));
const IndustryBenchmarksPage=lazy(()=>import('./pages/IndustryBenchmarksPage').then(module=>({default:module.IndustryBenchmarksPage})));
function AdminFeature({children}:{children:ReactNode}){
  return <AdminOnly><Suspense fallback={<div className="panel p-8" role="status">Loading administrator workspace…</div>}>{children}</Suspense></AdminOnly>;
}
function WorkspaceBootstrap(){const {user}=useAuth();const hydrate=useStudioStore(s=>s.hydrate),hydrated=useStudioStore(s=>s.hydrated),activeUserId=useStudioStore(s=>s.activeUserId);
  const errors=validateQuestionBank(assessmentQuestions);
  useEffect(()=>{void hydrate(user?.id);},[hydrate,user?.id]);
  if(errors.length)return <div className="m-8 bg-rose-50 p-6 text-rose-900 rounded-xl"><h1 className="text-xl font-bold">Invalid question bank configuration</h1><ul>{errors.map(e=><li key={e}>{e}</li>)}</ul><p>Correct src/data/assessmentQuestions.ts before continuing.</p></div>;
  if(!hydrated||(backendEnabled&&activeUserId!==user?.id))return <div className="min-h-screen flex items-center justify-center p-8 bg-slate-50 text-navy-900"><div className="text-center"><div className="h-10 w-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto"/><p className="mt-5 font-semibold">Loading your assessment workspace…</p></div></div>;
  return <AppLayout key={user?.id}/>;
}
function AdminOnly({children}:{children:ReactNode}){
  const {user}=useAuth();return user?.role==='admin'?<>{children}</>:<Navigate to="/my-assessments" replace/>;
}
function OrganizationProfileRequired(){
  const {user}=useAuth();
  const profile=useStudioStore(s=>s.organizationProfile);
  const error=useStudioStore(s=>s.profileError);
  if(backendEnabled&&user?.role==='client'&&!user.organization){
    if(error)return <div className="panel p-8" role="alert">Cannot verify your organization profile: {error}. Please refresh the page or contact support.</div>;
    if(!profile)return <Navigate to="/organization-profile" replace/>;
  }
  return <Outlet/>;
}
function Bootstrap(){
  return <AuthProvider><Routes>
    <Route path="login" element={<LoginPage/>}/>
    <Route element={<RequireAuth/>}>
      <Route path="change-password" element={<ChangeTemporaryPasswordPage/>}/>
      <Route path="/" element={<WorkspaceBootstrap/>}>
    <Route path="organization-profile" element={<ClientAssessmentEntry><CompanyInfoPage/></ClientAssessmentEntry>}/>
    <Route element={<OrganizationProfileRequired/>}>
    <Route path="company" element={<CompanyWorkspacePage/>}/>
    <Route path="company/section/:id" element={<CompanySectionPage/>}/>
    <Route index element={<ClientAssessmentEntry><LandingPage/></ClientAssessmentEntry>}/><Route path="assess" element={<ClientAssessmentEntry><AssessmentSelectionPage/></ClientAssessmentEntry>}/>
    <Route path="assess/company" element={<ClientAssessmentEntry><CompanyInfoPage/></ClientAssessmentEntry>}/>
    <Route path="assess/questions/:id" element={<AssessmentPage/>}/>
    <Route path="assess/review/:id" element={<ReviewPage/>}/>
    <Route path="results/:id" element={<ResultsPage/>}/><Route path="client/:id" element={<ClientSummaryPage/>}/>
    <Route path="admin" element={backendEnabled?<AdminOnly><ConsultantOverviewPage/></AdminOnly>:isPresentationMode?<ConsultantOverviewPage/>:<AdminDashboardPage/>}/>
    <Route path="my-assessments" element={<ConsultantOverviewPage/>}/>
    <Route path="admin/organizations" element={backendEnabled?<AdminOnly><CompanyAdministrationPage/></AdminOnly>:<Navigate to="/" replace/>}/>
    <Route path="admin/clients" element={backendEnabled?<AdminOnly><ClientDirectoryPage/></AdminOnly>:<Navigate to="/" replace/>}/>
    <Route path="admin/consultations" element={<AdminFeature><InitialConsultationsPage/></AdminFeature>}/>
    <Route path="admin/consultations/:id" element={<AdminFeature><InitialConsultationDetailPage/></AdminFeature>}/>
    <Route path="admin/maturity-insights" element={<AdminFeature><OrganizationMaturityInsightsPage/></AdminFeature>}/>
    <Route path="admin/industry-benchmarks" element={<AdminFeature><IndustryBenchmarksPage/></AdminFeature>}/>
    <Route path="admin/questions" element={backendEnabled?<AdminOnly><CloudQuestionBankPage/></AdminOnly>:isPresentationMode?<Navigate to="/" replace/>:<QuestionBankPage/>}/>
    <Route path="admin/settings" element={backendEnabled?<Navigate to="/" replace/>:isPresentationMode?<Navigate to="/" replace/>:<AdminSettingsPage/>}/>
    <Route path="findings" element={<FindingsPage/>}/><Route path="findings/:id" element={<FindingsPage/>}/>
    <Route path="process-map" element={<ProcessMapPage/>}/><Route path="process-map/:id" element={<ProcessMapPage/>}/>
    <Route path="blueprint" element={<BlueprintPage/>}/><Route path="blueprint/:id" element={<BlueprintPage/>}/>
    <Route path="my-findings" element={<MyFindingsPage/>}/>
    </Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></AuthProvider>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><Bootstrap/></BrowserRouter></StrictMode>);
