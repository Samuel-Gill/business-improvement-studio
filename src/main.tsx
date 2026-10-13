import {StrictMode,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Routes,Route,Navigate} from 'react-router-dom';
import {AppLayout} from './components/layout/AppLayout';
import {AuthProvider} from './auth/AuthProvider';
import {RequireAuth} from './components/auth/RequireAuth';
import {LoginPage} from './pages/LoginPage';
import {LandingPage} from './pages/LandingPage';
import {AssessmentSelectionPage} from './pages/AssessmentSelectionPage';
import {CompanyInfoPage} from './pages/CompanyInfoPage';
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
import {useStudioStore} from './store/useStudioStore';
import {assessmentQuestions} from './data/assessmentQuestions';
import {validateQuestionBank} from './services/assessmentService';
import './index.css';
function WorkspaceBootstrap(){const hydrate=useStudioStore(s=>s.hydrate),hydrated=useStudioStore(s=>s.hydrated);
  const errors=validateQuestionBank(assessmentQuestions);
  useEffect(()=>{void hydrate();},[hydrate]);
  if(errors.length)return <div className="m-8 bg-rose-50 p-6 text-rose-900 rounded-xl"><h1 className="text-xl font-bold">Invalid question bank configuration</h1><ul>{errors.map(e=><li key={e}>{e}</li>)}</ul><p>Correct src/data/assessmentQuestions.ts before continuing.</p></div>;
  if(!hydrated)return <div className="min-h-screen flex items-center justify-center p-8 bg-slate-50 text-navy-900"><div className="text-center"><div className="h-10 w-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto"/><p className="mt-5 font-semibold">Loading your local workspace…</p></div></div>;
  return <AppLayout/>;
}
function Bootstrap(){
  return <AuthProvider><Routes>
    <Route path="login" element={<LoginPage/>}/>
    <Route element={<RequireAuth/>}>
      <Route path="/" element={<WorkspaceBootstrap/>}>
    <Route index element={<LandingPage/>}/><Route path="assess" element={<AssessmentSelectionPage/>}/>
    <Route path="assess/company" element={<CompanyInfoPage/>}/>
    <Route path="assess/questions/:id" element={<AssessmentPage/>}/>
    <Route path="assess/review/:id" element={<ReviewPage/>}/>
    <Route path="results/:id" element={<ResultsPage/>}/><Route path="client/:id" element={<ClientSummaryPage/>}/>
    <Route path="admin" element={isPresentationMode?<ConsultantOverviewPage/>:<AdminDashboardPage/>}/>
    <Route path="admin/questions" element={isPresentationMode?<Navigate to="/" replace/>:<QuestionBankPage/>}/>
    <Route path="admin/settings" element={isPresentationMode?<Navigate to="/" replace/>:<AdminSettingsPage/>}/>
    <Route path="findings" element={<FindingsPage/>}/><Route path="findings/:id" element={<FindingsPage/>}/>
    <Route path="process-map" element={<ProcessMapPage/>}/><Route path="process-map/:id" element={<ProcessMapPage/>}/>
    <Route path="blueprint" element={<BlueprintPage/>}/><Route path="blueprint/:id" element={<BlueprintPage/>}/>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></AuthProvider>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><Bootstrap/></BrowserRouter></StrictMode>);
