import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {createBusinessAssessment,getQuestions} from '../services/assessmentService';
import {getDraftSummary,getSavedDrafts} from '../services/draftService';
import {useStudioStore} from '../store/useStudioStore';
import {writeCloudAssessment,finalizeCloudAssessment} from '../services/cloudService';
vi.mock('../services/supabaseClient',()=>({backendEnabled:true}));
vi.mock('../services/cloudService',()=>({writeCloudAssessment:vi.fn(),finalizeCloudAssessment:vi.fn()}));
const write=vi.mocked(writeCloudAssessment),finalize=vi.mocked(finalizeCloudAssessment);
function draft(){return createBusinessAssessment({organizationName:'Test Company',industry:'Services',contactPerson:'Test',contactEmail:'test@example.test',assessmentType:'quick',consent:true},{},undefined,['hr']);}
beforeEach(()=>{vi.useFakeTimers();write.mockReset().mockResolvedValue();finalize.mockReset().mockResolvedValue();useStudioStore.setState({records:[],activeUserId:'owner',storageError:undefined});});
afterEach(()=>{useStudioStore.getState().clearSession();vi.useRealTimers();});
describe('answered draft lifecycle with existing save queues',()=>{
  it('uses Detailed for a new Business Assessment even if the profile retains a legacy Quick preference',()=>{expect(draft().type).toBe('detailed');expect(draft().questionSnapshot.every(question=>question.detailedAssessment)).toBe(true);});
  it('hides an empty record after starting, browsing domains and flushing the save queue',async()=>{
    const record=draft();await useStudioStore.getState().updateRecord(record);await useStudioStore.getState().rememberQuestionPosition(record.id,getQuestions(record)[2].id);await useStudioStore.getState().savePendingDrafts();
    expect(getSavedDrafts(useStudioStore.getState().records)).toEqual([]);expect(useStudioStore.getState().records).toHaveLength(1);
  });
  it.each(['unknown','not_applicable','Established'])('makes one %s answer resumable and flushes it before navigation',async value=>{
    const record=draft();await useStudioStore.getState().updateRecord(record);const question=getQuestions(record)[0];
    await useStudioStore.getState().updateAnswer(record.id,question.id,{value,updatedAt:record.updatedAt});
    await useStudioStore.getState().savePendingDrafts();
    expect(getSavedDrafts(useStudioStore.getState().records)).toHaveLength(1);
    expect(write.mock.calls.at(-1)?.[0].answers[question.id].value).toBe(value);
  });
  it('surfaces failed save errors, retains progress and allows a reliable retry',async()=>{
    const record=draft();await useStudioStore.getState().updateRecord(record);const question=getQuestions(record)[0];await useStudioStore.getState().updateAnswer(record.id,question.id,{value:'Established',updatedAt:record.updatedAt});
    write.mockRejectedValueOnce(new Error('Connection lost'));
    await expect(useStudioStore.getState().savePendingDrafts()).rejects.toThrow(/Connection lost/);expect(useStudioStore.getState().storageError).toContain('Could not save');
    await useStudioStore.getState().savePendingDrafts();expect(useStudioStore.getState().storageError).toBeUndefined();expect(write.mock.calls.at(-1)?.[0].answers[question.id].value).toBe('Established');
  });
  it('shows Review & Submit for fully answered drafts and removes submitted records from resume lists',async()=>{
    const record=draft();await useStudioStore.getState().updateRecord(record);
    for(const question of getQuestions(record))await useStudioStore.getState().updateAnswer(record.id,question.id,{value:'unknown',updatedAt:record.updatedAt});
    expect(getDraftSummary(useStudioStore.getState().records[0]).allAnswered).toBe(true);
    await useStudioStore.getState().submitAssessment(record.id);expect(getSavedDrafts(useStudioStore.getState().records)).toEqual([]);expect(finalize).toHaveBeenCalledOnce();
  });
});
