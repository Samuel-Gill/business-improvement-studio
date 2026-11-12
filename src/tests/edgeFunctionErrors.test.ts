import {describe,expect,it} from 'vitest';
import {describeEdgeFunctionFailure} from '../services/edgeFunctionErrors';

describe('Edge Function error reporting',()=>{
  it('reads an actionable message from a non-2xx response',async()=>{
    const response=new Response(JSON.stringify({error:'Check Supabase Edge Function secrets: GOOGLE_APPS_SCRIPT_URL'}),
      {status:503,headers:{'Content-Type':'application/json'}});
    const error={message:'Edge Function returned a non-2xx status code',context:response};
    expect(await describeEdgeFunctionFailure(error,null,'Email failed'))
      .toBe('Check Supabase Edge Function secrets: GOOGLE_APPS_SCRIPT_URL (HTTP 503)');
  });
  it('hides technical HTTP codes on the client creation form',async()=>{
    const response=new Response(JSON.stringify({error:'This company already has a Company Administrator. Choose Team Contributor.'}),
      {status:409,headers:{'Content-Type':'application/json'}});
    const error={message:'Edge Function returned a non-2xx status code',context:response};
    expect(await describeEdgeFunctionFailure(error,null,'Could not create client',{includeHttpStatus:false}))
      .toBe('This company already has a Company Administrator. Choose Team Contributor.');
  });
  it('summarizes per-notification errors without printing a provider payload',async()=>{
    expect(await describeEdgeFunctionFailure(null,{accepted:false,results:[
      {kind:'client_receipt',error:'Quota reached'},
      {kind:'admin_submission',status:'sent'}
    ]},'Email failed')).toBe('client receipt: Quota reached');
  });
  it('handles a network failure with no HTTP response',async()=>{
    expect(await describeEdgeFunctionFailure(new Error('Failed to fetch'),null,'Email failed')).toBe('Failed to fetch');
  });
});
