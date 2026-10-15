import {beforeEach,describe,expect,it,vi} from 'vitest';
import {createAssessment} from '../services/assessmentService';
import {assessmentQuestions} from '../data/assessmentQuestions';
import {useStudioStore} from '../store/useStudioStore';
import {finalizeCloudAssessment} from '../services/cloudService';
import type {CompanyInfo} from '../types/assessment';

vi.mock('../services/supabaseClient',()=>({backendEnabled:true}));
vi.mock('../services/cloudService',()=>({finalizeCloudAssessment:vi.fn()}));

const company:CompanyInfo={
  organizationName:'Example Company',industry:'Services',contactPerson:'Example Person',
  contactEmail:'example@example.org',assessmentType:'quick',consent:true
};
const finalize=vi.mocked(finalizeCloudAssessment);

beforeEach(()=>{
  finalize.mockReset();
  const draft=createAssessment(company,'quick',{},assessmentQuestions,['hr']);
  useStudioStore.setState({records:[draft],activeUserId:'example-user-id',storageError:undefined});
});

describe('saved draft finalization',()=>{
  it('does not mark a draft submitted until Supabase confirms the update',async()=>{
    let accept!:()=>void;
    finalize.mockImplementation(()=>new Promise<void>(resolve=>{accept=resolve;}));
    const id=useStudioStore.getState().records[0].id;
    const promise=useStudioStore.getState().submitAssessment(id);
    // The asynchronous save queue may yield multiple times before the database update.
    for(let n=0;n<20&&!finalize.mock.calls.length;n++)await Promise.resolve();
    expect(finalize).toHaveBeenCalledOnce();
    expect(useStudioStore.getState().records[0].stage).toBe('draft');
    accept();
    const result=await promise;
    expect(result.stage).toBe('submitted');
    expect(useStudioStore.getState().records[0].stage).toBe('submitted');
    expect(result.submittedAt).toBeTruthy();
  });

  it('keeps saved assessment editable when Supabase declines submission',async()=>{
    finalize.mockRejectedValue(Object.assign(new Error('permission denied'),{code:'42501'}));
    const id=useStudioStore.getState().records[0].id;
    await expect(useStudioStore.getState().submitAssessment(id)).rejects.toThrow('permission denied');
    expect(useStudioStore.getState().records[0].stage).toBe('draft');
    expect(useStudioStore.getState().storageError).toContain('permission denied');
  });
});
