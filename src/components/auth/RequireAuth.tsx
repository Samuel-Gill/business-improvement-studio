import {Navigate,Outlet,useLocation} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';

/** One shared guard covers every application route, including deep links. */
export function RequireAuth() {
  const {user,ready} = useAuth();
  const location = useLocation();
  if (!ready) return <div className="min-h-screen flex items-center justify-center text-slate-600">Checking your session…</div>;
  if (!ready) return <div className="min-h-screen flex items-center justify-center text-slate-600">Checking your session…</div>;
  if (!user) {
    return <Navigate to="/login" replace state={{from: location.pathname + location.search + location.hash}}/>;
  }
  return <Outlet/>;
}
