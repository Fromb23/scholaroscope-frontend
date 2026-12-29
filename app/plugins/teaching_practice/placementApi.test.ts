import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/app/core/api/client', () => ({ apiClient: { get, post } }));

import { placementAPI, placementTeachingAPI } from './placementApi';

beforeEach(() => { get.mockReset(); post.mockReset(); });

describe('placement boundary', () => {
  it('uses an owned school reference and resumes by placement ID', async () => {
    post.mockResolvedValueOnce({ data: { placement_id: 12, environment_id: 21 } });
    get.mockResolvedValueOnce({ data: { placement_id: 12, revision: 3, truncated_resources: ['learner'] } });
    await placementAPI.begin(8, { reference_code: 'school-1', name: 'School One' });
    expect(post).toHaveBeenCalledWith('/teaching-practice/placements/', {
      enrollment_id: 8, school: { reference_code: 'school-1', name: 'School One' },
    });
    expect((await placementAPI.snapshot(12)).truncated_resources).toEqual(['learner']);
    expect(get).toHaveBeenCalledWith('/teaching-practice/placements/12/');
  });

  it('preserves the configuration command and live revision', async () => {
    post.mockResolvedValue({ data: { revision: 4, accepted_replay: false } });
    const command = { operation_id: 'draft-1', expected_revision: 3, action: 'validate' as const, data: {} };
    await placementAPI.configure(12, command);
    expect(post).toHaveBeenCalledWith('/teaching-practice/placements/12/configure/', command);
  });

  it('keeps teaching reads and retries inside the selected placement, class and term', async () => {
    const context = { placementId: 12, classSubjectId: 42, termId: 7 };
    get.mockResolvedValue({ data: { environment_id: 21, commands: ['attendance_save'], results: [], next_after: null } });
    post.mockResolvedValue({ data: { accepted_replay: true, revision: 5 } });
    await placementTeachingAPI.capabilities(context);
    await placementTeachingAPI.read(context, 'attendance', 100);
    const command = { operation_id: 'save-1', expected_revision: 4, action: 'attendance_save' as const,
      data: { id: 55, attendance_records: [{ student_id: 90, status: 'PRESENT' }] } };
    expect(await placementTeachingAPI.command(context, command)).toEqual({ accepted_replay: true, revision: 5 });
    expect(get).toHaveBeenNthCalledWith(1, '/teaching-practice/placements/12/teaching/', { params: {
      class_subject_id: 42, term_id: 7, resource: 'capabilities',
    } });
    expect(get).toHaveBeenNthCalledWith(2, '/teaching-practice/placements/12/teaching/', { params: {
      class_subject_id: 42, term_id: 7, resource: 'attendance', after: 100,
    } });
    expect(post).toHaveBeenCalledWith('/teaching-practice/placements/12/teaching/', {
      class_subject_id: 42, term_id: 7, ...command,
    });
  });
});
