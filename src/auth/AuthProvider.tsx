import {createContext,useCallback,useContext,useEffect,useState,type ReactNode} from 'react';
import {lookupAccount,verifyCredentials,type AuthUser} from '../config/authConfig';
import {backendEnabled,supabase} from '../services/supabaseClient';
import {useStudioStore} from '../store/useStudioStore';
import {usernameLoginEmail} from '../services/usernameLogin';

const SESSION_KEY='tsg-access-account';
type AuthContextValue={
  user:AuthUser|null; ready:boolean; signIn:(identifier:string,password:string)=>Promise<boolean>;
  signOut:()=>Promise<void>; refreshIdentity:()=>void;
};
const AuthContext=createContext<AuthContextValue|null>(null);
function restoreLocal():AuthUser|null{
  try{return lookupAccount(window.sessionStorage.getItem(SESSION_KEY));}catch{return null;}
}
export function AuthProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<AuthUser|null>(backendEnabled?null:restoreLocal);
  const [ready,setReady]=useState(!backendEnabled);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const client=supabase;
    if(!client)return;
    let active=true;let sequence=0;
    const refresh=async()=>{
      const current=++sequence;
      try{
        // getUser verifies the token with Supabase Auth; never trust a cached role.
        const {data:{user:remoteUser},error}=await client.auth.getUser();
        if(error||!remoteUser){if(active&&current===sequence)setUser(null);return;}
        const {data:profile,error:profileError}=await client.from('profiles')
          .select('role,display_name,is_active,username').eq('id',remoteUser.id).single();
        if(profileError||!profile){if(active&&current===sequence)setUser(null);return;}
        if(!profile.is_active){
          if(active&&current===sequence){setUser(null);useStudioStore.getState().clearSession();}
          await client.auth.signOut({scope:'local'}).catch(()=>{});
          return;
        }
        // Organization membership is optional; all pre-migration client accounts stay standalone.
        // The server enforces membership again on every organization RPC.
        const {data:membership}=profile.role==='client'
          ?await client.from('organization_memberships').select('organization_id,member_role').eq('user_id',remoteUser.id).maybeSingle()
          :{data:null};
        if(active&&current===sequence)setUser({id:remoteUser.id,role:profile.role==='admin'?'admin':'client',
          organization:membership?{id:membership.organization_id,role:membership.member_role}:undefined,
          mustChangePassword:profile.role==='client' && remoteUser.app_metadata?.tsg_password_reset_required===true,
          displayName:profile.display_name||profile.username||remoteUser.email||'Client',email:profile.username?'':remoteUser.email||''});
      }catch{if(active&&current===sequence)setUser(null);}
      finally{if(active&&current===sequence)setReady(true);}
    };
    const {data:{subscription}}=client.auth.onAuthStateChange(()=>{
      // Defer async Supabase calls outside the synchronous auth callback.
      setTimeout(()=>{if(active)void refresh();},0);
    });
    // An administrator may deactivate this client while a tab is open.
    // Poll and refresh on focus so cached assessment screens are cleared promptly.
    const onFocus=()=>{if(active)void refresh();};
    const interval=window.setInterval(onFocus,60000);
    window.addEventListener('focus',onFocus);
    void refresh();
    return ()=>{active=false;sequence++;subscription.unsubscribe();window.clearInterval(interval);window.removeEventListener('focus',onFocus);};
  },[revision]);
  const signIn=useCallback(async(identifier:string,password:string):Promise<boolean>=>{
    if(supabase){
      const loginId=identifier.trim();
      // Existing administrators/clients can still sign in with email; new clients use username.
      let email=loginId;
      if(!loginId.includes('@')){
        try{email=usernameLoginEmail(loginId);}catch{return false;}
      }
      const {error}=await supabase.auth.signInWithPassword({email,password});
      if(error)return false;
      setReady(false);setRevision(n=>n+1);
      return true;
    }
    const matched=verifyCredentials(identifier,password);
    if(!matched)return false;
    setUser(matched);
    try{sessionStorage.setItem(SESSION_KEY,matched.id);}catch{/* only until reload */}
    return true;
  },[]);
  const signOut=useCallback(async()=>{
    if(supabase){await supabase.auth.signOut({scope:'local'});useStudioStore.getState().clearSession();setUser(null);setReady(true);}
    else{try{sessionStorage.removeItem(SESSION_KEY);}catch{/* noop */}setUser(null);}
  },[]);
  const refreshIdentity=useCallback(()=>{setReady(false);setRevision(n=>n+1);},[]);
  return <AuthContext.Provider value={{user,ready,signIn,signOut,refreshIdentity}}>{children}</AuthContext.Provider>;
}
export function useAuth(){const context=useContext(AuthContext);if(!context)throw new Error('useAuth must be inside AuthProvider');return context;}
