import type {ReactNode} from 'react';
import {Navigate} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';

/** Only clients start assessments or maintain their organization profile.
 * Administrator access to existing assessment records is unaffected.
 */
export function ClientAssessmentEntry({children}:{children:ReactNode}){
  const {user}=useAuth();
  return user?.role==='admin'?<Navigate to="/admin" replace/>:<>{children}</>;
}
