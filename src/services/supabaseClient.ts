import {createClient} from '@supabase/supabase-js';

// Deliberately optional: no environment variables means the original local-only application.
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
if (Boolean(url) !== Boolean(key)) throw new Error('Both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required for cloud mode.');
export const backendEnabled = Boolean(url && key);
export const supabase = backendEnabled
  ? createClient(url!,key!,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})
  : null;
