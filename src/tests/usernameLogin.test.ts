import {describe,expect,it} from 'vitest';
import {isUsernameLoginEmail,isValidClientUsername,normalizeClientUsername,usernameLoginEmail} from '../services/usernameLogin';

describe('client username sign-in',()=>{
  it('normalizes a typed username without generating one for the admin',()=>{
    expect(normalizeClientUsername(' tsg01 ')).toBe('TSG01');
    expect(usernameLoginEmail('tsg01')).toBe(usernameLoginEmail('TSG01'));
    expect(usernameLoginEmail(' TSG01 ')).toBe('tsg01@client-login.tsg.invalid');
  });
  it('validates username length and characters consistently',()=>{
    expect(isValidClientUsername('TSG01')).toBe(true);
    for(const value of ['A','1TSG','a.b','a@b.com','a b','\n'])expect(isValidClientUsername(value)).toBe(false);
    expect(()=>usernameLoginEmail('client@example.com')).toThrow('Invalid client username');
  });
  it('distinguishes internal Auth identities from real notification addresses',()=>{
    expect(isUsernameLoginEmail('tsg01@client-login.tsg.invalid')).toBe(true);
    expect(isUsernameLoginEmail('client@company.com')).toBe(false);
  });
});
