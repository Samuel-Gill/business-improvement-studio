/** Supabase injects legacy JWT keys and/or new publishable/secret-key maps.
 * The project key names differ across Supabase generations. Never log keys.
 * For the deployed handlers, the secret key is used only on the server.
 */
function mapDefault(name: string): string {
  try {
    const value = JSON.parse(Deno.env.get(name) || '{}') as Record<string, unknown>;
    return typeof value?.default === 'string' ? value.default : '';
  } catch {
    return '';
  }
}
export function projectCredentials(): {url: string; publicKey: string; serviceKey: string} {
  return {
    url: Deno.env.get('SUPABASE_URL') || '',
    publicKey: Deno.env.get('SUPABASE_ANON_KEY') || mapDefault('SUPABASE_PUBLISHABLE_KEYS'),
    serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || mapDefault('SUPABASE_SECRET_KEYS'),
  };
}
