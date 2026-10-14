import {useEffect,useState} from 'react';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {listProfiles} from '../services/cloudService';

type Profile={id:string;email:string;display_name:string;role:string;created_at:string};
export function ClientDirectoryPage(){
  const [profiles,setProfiles]=useState<Profile[]>([]),[error,setError]=useState('');
  useEffect(()=>{void listProfiles().then(setProfiles).catch(e=>setError(e instanceof Error?e.message:'Unable to load clients'));},[]);
  return <div className="space-y-6"><PageHeading eyebrow="ADMIN / CLIENTS" title="Client directory" description="Registered user accounts and their assigned access level."/>
    <InfoBanner>User accounts and initial passwords are managed in Supabase Authentication. Administrator privileges are granted only using the secure SQL Editor, not through client-side controls.</InfoBanner>
    {error&&<InfoBanner tone="warning">{error}</InfoBanner>}
    <div className="panel overflow-x-auto"><table className="w-full text-sm text-left min-w-[580px]"><thead><tr className="bg-slate-50 dark:bg-slate-800"><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Role</th><th className="p-4">Created</th></tr></thead><tbody>{profiles.map(profile=><tr className="border-t border-slate-100 dark:border-slate-700" key={profile.id}><td className="p-4 font-semibold">{profile.display_name}</td><td className="p-4">{profile.email}</td><td className="p-4 capitalize">{profile.role}</td><td className="p-4">{new Date(profile.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>
  </div>;
}
