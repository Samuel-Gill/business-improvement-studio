/** Username-only client accounts use a deterministic, non-deliverable identity for
 * Supabase Auth email/password sign-in. Real notification addresses are stored
 * separately in Organization Profile; never send email to this identity.
 */
export const USERNAME_LOGIN_DOMAIN='client-login.tsg.invalid';
export const USERNAME_PATTERN=/^[A-Z][A-Z0-9_-]{2,31}$/;

export function normalizeClientUsername(value:string):string{
  return value.trim().toUpperCase();
}
export function isValidClientUsername(value:string):boolean{
  return USERNAME_PATTERN.test(normalizeClientUsername(value));
}
export function usernameLoginEmail(username:string):string{
  const normalized=normalizeClientUsername(username);
  if(!USERNAME_PATTERN.test(normalized))throw new Error('Invalid client username');
  return `${normalized.toLowerCase()}@${USERNAME_LOGIN_DOMAIN}`;
}
export function isUsernameLoginEmail(email:string):boolean{
  return email.toLowerCase().endsWith(`@${USERNAME_LOGIN_DOMAIN}`);
}
