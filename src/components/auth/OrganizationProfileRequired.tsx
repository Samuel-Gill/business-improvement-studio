import {Navigate,Outlet} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';
import {useStudioStore} from '../../store/useStudioStore';
import {backendEnabled} from '../../services/supabaseClient';

/** Keep first-time Company Administrators on organization setup until saved.
 * Company contributors are not required to complete the shared profile.
 */
export function OrganizationProfileRequired(){
  const {user}=useAuth();
  const profile=useStudioStore(s=>s.organizationProfile);
  const error=useStudioStore(s=>s.profileError);
  // A first-time Company Administrator must complete the shared profile before
  // starting or submitting the company's assessment. Contributors are exempt.
  if(backendEnabled&&user?.role==='client'&&(!user.organization||user.organization.role==='company_admin')){
    if(error)return <div className="panel p-8" role="alert">Cannot verify your organization profile: {error}. Please refresh the page or contact support.</div>;
    if(!profile)return <Navigate to="/organization-profile" replace/>;
  }
  return <Outlet/>;
}
