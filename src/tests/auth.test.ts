import {describe,expect,it} from 'vitest';
import {authConfig,lookupAccount,verifyCredentials} from '../config/authConfig';

describe('demo access configuration',()=>{
  it('has separate administrator and client logins',()=>{
    expect(authConfig.accounts.map(a=>a.role)).toEqual(['admin','client']);
    expect(new Set(authConfig.accounts.map(a=>a.username)).size).toBe(2);
  });
  it('accepts username or email without case sensitivity',()=>{
    const [admin,client]=authConfig.accounts;
    expect(verifyCredentials(admin.username.toUpperCase(),admin.password)?.role).toBe('admin');
    expect(verifyCredentials(`  ${client.email.toUpperCase()}  `,client.password)?.role).toBe('client');
  });
  it('rejects wrong passwords, unknown users, and empty values',()=>{
    const account=authConfig.accounts[0];
    expect(verifyCredentials(account.username,account.password.toLowerCase())).toBeNull();
    expect(verifyCredentials(account.username,'wrong')).toBeNull();
    expect(verifyCredentials('unknown',account.password)).toBeNull();
    expect(verifyCredentials('',account.password)).toBeNull();
    expect(verifyCredentials(account.username,'')).toBeNull();
  });
  it('only exposes public user fields to the session',()=>{
    const account=authConfig.accounts[0];
    const user=verifyCredentials(account.username,account.password);
    expect(user).toEqual({id:'admin',role:'admin',displayName:'Administrator',email:'admin@tsg.local'});
    expect(user).not.toHaveProperty('password');
    expect(lookupAccount('client')?.role).toBe('client');
    expect(lookupAccount('not-configured')).toBeNull();
  });
});
