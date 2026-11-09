import {Navigate,Outlet,useLocation} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';
import {backendEnabled} from '../../services/supabaseClient';

/** One shared guard covers every application route, including deep links. */
export function RequireAuth() {
  const {user,ready} = useAuth();
  const location = useLocation();
  if (!ready) return <div className="min-h-screen flex items-center justify-center text-slate-600">Checking your session…</div>;
  if (!ready) return <div className="min-h-screen flex items-center justify-center text-slate-600">Checking your session…</div>;
  if (!user) {
    return <Navigate to="/login" replace state={{from: location.pathname + location.search + location.hash}}/>;
  }
  // This page is outside the normal workspace bootstrap. Reset-required clients
  // cannot browse assessment routes until they replace the temporary password.
  if(backendEnabled && user.role==='client' && user.mustChangePassword && location.pathname!=='/change-password')
    return <Navigate to="/change-password" replace/>;
  if(location.pathname==='/change-password' && (!backendEnabled||!user.mustChangePassword))
    return <Navigate to={user.role==='admin'?'/admin':user.organization?'/company':'/my-assessments'} replace/>;
  return <Outlet/>;
}
