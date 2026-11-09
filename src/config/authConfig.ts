/**
 * Frontend-only demonstration accounts.
 * IMPORTANT: Values in this file are shipped to every visitor in the JavaScript bundle.
 * These passwords are NOT secrets, and this is NOT production authentication.
 * Replace with backend authentication and server-side authorization before using real client data.
 */
export const authConfig = {
  accounts: [
    {
      id: 'admin',
      role: 'admin',
      displayName: 'Administrator',
      username: 'admin',
      email: 'admin@tsg.local',
      password: 'TSG-Admin-2026!'
    },
    {
      id: 'client',
      role: 'client',
      displayName: 'Client',
      username: 'client',
      email: 'client@tsg.local',
      password: 'TSG-Client-2026!'
    }
  ]
} as const;

export type AppRole = (typeof authConfig.accounts)[number]['role'];
export type AccountId = string;
export type AuthUser = {
  id: AccountId;
  role: AppRole;
  displayName: string;
  email: string;
  mustChangePassword?: boolean;
  organization?: {id:string;role:'company_admin'|'contributor'};
};

function publicAccount(account: (typeof authConfig.accounts)[number]): AuthUser {
  return {
    id: account.id,
    role: account.role,
    displayName: account.displayName,
    email: account.email
  };
}

/** Username OR email, case-insensitive; password remains case-sensitive. */
export function verifyCredentials(identifier: string, password: string): AuthUser | null {
  const key = identifier.trim().toLowerCase();
  if (!key || !password) return null;
  const account = authConfig.accounts.find(
    item => item.username.toLowerCase() === key || item.email.toLowerCase() === key
  );
  return account && account.password === password ? publicAccount(account) : null;
}

/** Restore a configured user by ID without trusting persisted role/display properties. */
export function lookupAccount(id: string | null): AuthUser | null {
  const account = authConfig.accounts.find(item => item.id === id);
  return account ? publicAccount(account) : null;
}
