import type {ReactNode} from 'react';
import {Navigate,useLocation} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';

/** Only clients start assessments or maintain their organization profile.
 * Administrator access to existing assessment records is unaffected.
 */
export function ClientAssessmentEntry({children}:{children:ReactNode}){
  const {user}=useAuth();
  const {pathname}=useLocation();
  if(user?.role==='admin')return <Navigate to="/admin" replace/>;
  if(user?.organization){
    if(pathname==='/organization-profile'&&user.organization.role==='company_admin')return <>{children}</>;
    return <Navigate to="/company" replace/>;
  }
  return <>{children}</>;
}
