// Shared pure helpers for the administrator password-reset workflow.
// Nothing returned by these helpers is ever persisted to application tables.
const UPPER='ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER='abcdefghijkmnopqrstuvwxyz';
const DIGITS='23456789';
const SYMBOLS='!@#$%*-_+';
const GROUPS=[UPPER,LOWER,DIGITS,SYMBOLS] as const;
const ALPHABET=GROUPS.join('');

function secureIndex(length:number):number {
  if(!globalThis.crypto?.getRandomValues)throw new Error('Secure random generator unavailable');
  const bytes=new Uint8Array(1);
  const upper=256-256%length;
  do{globalThis.crypto.getRandomValues(bytes);}while(bytes[0]>=upper);
  return bytes[0]%length;
}

export function generateTemporaryClientPassword():string {
  // Guarantee each character class while retaining uniform random selection.
  const chars=GROUPS.map(group=>group[secureIndex(group.length)]);
  while(chars.length<24)chars.push(ALPHABET[secureIndex(ALPHABET.length)]);
  for(let i=chars.length-1;i>0;i--){const j=secureIndex(i+1);[chars[i],chars[j]]=[chars[j],chars[i]];}
  return chars.join('');
}

export function validClientReplacementPassword(value:unknown):value is string {
  return typeof value==='string' && value.length>=12 && value.length<=128
    && /[A-Z]/.test(value)&&/[a-z]/.test(value)&&/[0-9]/.test(value)&&/[^A-Za-z0-9]/.test(value);
}

/** Short-lived proof of possession; input has 24 characters of CSPRNG entropy.
 * The digest (not the password) is stored in Supabase Auth app_metadata only.
 */
export async function temporaryPasswordDigest(password:string):Promise<string>{
  const input=new TextEncoder().encode(password);
  const digest=await crypto.subtle.digest('SHA-256',input);
  return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
}

/** Fixed-length comparison to avoid leaking matching prefix lengths. */
export function equalDigest(a:unknown,b:string):boolean{
  if(typeof a!=='string'||a.length!==64||b.length!==64)return false;
  let mismatch=0;
  for(let i=0;i<64;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);
  return mismatch===0;
}
