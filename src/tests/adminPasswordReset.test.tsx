import {describe,it,expect} from 'vitest';
import {generateTemporaryClientPassword,validClientReplacementPassword,temporaryPasswordDigest,equalDigest} from '../../supabase/functions/_shared/clientPasswordReset';
import {renderToStaticMarkup} from 'react-dom/server';
import {ResetClientPasswordPanel} from '../components/admin/ResetClientPasswordPanel';

describe('secure client password reset',()=>{
  it('creates unique, strong 24-character temporary secrets using WebCrypto',()=>{
    const values=new Set(Array.from({length:100},generateTemporaryClientPassword));
    expect(values.size).toBe(100);
    for(const value of values){
      expect(value).toHaveLength(24);
      expect(validClientReplacementPassword(value)).toBe(true);
    }
  });
  it('requires proof of possession of the temporary secret',async()=>{
    const secret=generateTemporaryClientPassword();
    const hash=await temporaryPasswordDigest(secret);
    expect(hash).toHaveLength(64);
    expect(hash).not.toContain(secret);
    expect(equalDigest(hash,await temporaryPasswordDigest(secret))).toBe(true);
    expect(equalDigest(hash,await temporaryPasswordDigest('SomethingDifferent12!'))).toBe(false);
  });
  it('rejects weak replacement passwords',()=>{
    expect(validClientReplacementPassword('myshortpassword')).toBe(false);
    expect(validClientReplacementPassword('alllowercasebutlong')).toBe(false);
    expect(validClientReplacementPassword('AllLettersOnlyPassword')).toBe(false);
    expect(validClientReplacementPassword('Allletters123456')).toBe(false);
    expect(validClientReplacementPassword('StrongPassword12!')).toBe(true);
  });
  it('requires confirmation before resetting an identified client account',()=>{
    const html=renderToStaticMarkup(<ResetClientPasswordPanel profile={{
      id:'00000000-0000-4000-8000-000000000002',role:'client',display_name:'HR User',
      username:'ACME_HR',email:'',is_active:true,created_at:'2026-01-01',
      organizationName:'Acme',industry:'Manufacturing',first_name:'HR',last_name:'User'
    }} onClose={()=>{}}/>);
    expect(html).toContain('ACME_HR');
    expect(html).toContain('Type');
    expect(html).toContain('disabled');
    expect(html).toContain('temporary password');
  });
});
