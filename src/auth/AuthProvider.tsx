import {createContext,useCallback,useContext,useState,type ReactNode} from 'react';
import {lookupAccount,verifyCredentials,type AuthUser} from '../config/authConfig';

const SESSION_KEY = 'tsg-access-account';
type AuthContextValue = {
  user: AuthUser | null;
  signIn: (identifier: string, password: string) => boolean;
  signOut: () => void;
};
const AuthContext = createContext<AuthContextValue | null>(null);

function restoreUser(): AuthUser | null {
  try {
    return lookupAccount(window.sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function AuthProvider({children}: {children: ReactNode}) {
  const [user,setUser] = useState<AuthUser | null>(restoreUser);
  const signIn = useCallback((identifier: string,password: string): boolean => {
    const matched = verifyCredentials(identifier,password);
    if (!matched) return false;
    setUser(matched);
    try {window.sessionStorage.setItem(SESSION_KEY,matched.id);} catch {/* session lasts until reload */}
    return true;
  },[]);
  const signOut = useCallback(() => {
    try {window.sessionStorage.removeItem(SESSION_KEY);} catch {/* continue */}
    setUser(null);
  },[]);
  return <AuthContext.Provider value={{user,signIn,signOut}}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
