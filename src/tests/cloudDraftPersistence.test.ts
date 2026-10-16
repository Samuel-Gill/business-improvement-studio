import {beforeEach,describe,expect,it,vi} from 'vitest';
import {createAssessment} from '../services/assessmentService';
import {assessmentQuestions} from '../data/assessmentQuestions';
import {writeCloudAssessment} from '../services/cloudService';
import type {CompanyInfo} from '../types/assessment';

const mocked=vi.hoisted(()=>({
  getUser:vi.fn(),from:vi.fn()
}));
vi.mock('../services/supabaseClient',()=>({
  supabase:{auth:{getUser:mocked.getUser},from:mocked.from},backendEnabled:true
}));
const company:CompanyInfo={
  organizationName:'Demo Company',industry:'Services',contactPerson:'Demo',
  contactEmail:'demo@example.org',assessmentType:'quick',consent:true
};
const owner='00000000-0000-4000-8000-000000000001';
const draft=createAssessment(company,'quick',{},assessmentQuestions,['hr']);
// The original scope is deliberately different from the administrator's
// *current* assignment. Existing drafts retain their frozen assessment scope.
draft.selectedDomains=['hr','test'];

function selectOne(result:{data:unknown,error:Error|null}){
  const query={
    eq:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),
    maybeSingle:vi.fn().mockResolvedValue(result)
  };
  return query;
}

beforeEach(()=>{
  mocked.from.mockReset();mocked.getUser.mockReset();
  mocked.getUser.mockResolvedValue({data:{user:{id:owner}},error:null});
});

describe('Supabase draft persistence after scope changes',()=>{
  it('updates a previously saved draft without triggering an INSERT scope check',async()=>{
    const updated=selectOne({data:{id:draft.id},error:null});
    const update=vi.fn().mockReturnValue(updated);
    mocked.from.mockReturnValue({update});

    await writeCloudAssessment(draft,owner);

    expect(mocked.from).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({data:draft,updated_at:draft.updatedAt});
    expect(updated.eq).toHaveBeenCalledWith('stage','draft');
    expect(updated.maybeSingle).toHaveBeenCalledOnce();
  });

  it('inserts a genuinely new draft so database assignment checks still run',async()=>{
    const updated=selectOne({data:null,error:null});
    const existing=selectOne({data:null,error:null});
    const insert=vi.fn().mockResolvedValue({error:null});
    mocked.from.mockReturnValueOnce({update:vi.fn().mockReturnValue(updated)})
      .mockReturnValueOnce({select:vi.fn().mockReturnValue(existing)})
      .mockReturnValueOnce({insert});

    await writeCloudAssessment(draft,owner);

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({id:draft.id,stage:'draft'}));
    expect(mocked.from).toHaveBeenCalledTimes(3);
  });

  it('never falls back to INSERT if a persisted draft update is rejected',async()=>{
    const problem=Object.assign(new Error('Assessment question scope cannot be modified after creation'),{code:'P0001'});
    const updated=selectOne({data:null,error:problem});
    mocked.from.mockReturnValue({update:vi.fn().mockReturnValue(updated)});

    await expect(writeCloudAssessment(draft,owner)).rejects.toThrow('Assessment question scope cannot be modified');
    expect(mocked.from).toHaveBeenCalledTimes(1);
  });

  it('does not recreate submitted assessments as drafts',async()=>{
    const updated=selectOne({data:null,error:null});
    const existing=selectOne({data:{stage:'submitted'},error:null});
    mocked.from.mockReturnValueOnce({update:vi.fn().mockReturnValue(updated)})
      .mockReturnValueOnce({select:vi.fn().mockReturnValue(existing)});

    await expect(writeCloudAssessment(draft,owner)).rejects.toThrow('no longer an editable draft');
    expect(mocked.from).toHaveBeenCalledTimes(2);
  });
});
