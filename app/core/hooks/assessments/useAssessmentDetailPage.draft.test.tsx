import { createElement, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createMemoryClassroomDraftStorage,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import {
  AssessmentScoreStatus,
  AssessmentStatus,
  type AssessmentDetail,
  type AssessmentScore,
} from '@/app/core/types/assessment';
import { useAssessmentDetailPage } from './useAssessmentDetailPage';

const mocks = vi.hoisted(() => ({
  assessment: null as unknown,
  scores: [] as unknown[],
  bulkEntry: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '41' }),
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 5 },
    activeOrg: { id: 7 },
    workspaceGeneration: 2,
    activeOperatingContext: 'MY_TEACHING',
    capabilities: { can_manage_assessments: false, permissions: [] },
  }),
}));

vi.mock('@/app/core/hooks/useInstructorCohortAccess', () => ({
  useInstructorCohortAccess: () => ({
    isTeachingActor: true,
    cohortSubjectIds: [12],
  }),
}));

vi.mock('@/app/core/hooks/useAssessments', () => ({
  useAssessmentDetail: () => ({
    assessment: mocks.assessment,
    loading: false,
    error: null,
    finalizing: false,
    reopening: false,
    deleting: false,
    refetch: vi.fn(),
    activateAssessment: vi.fn(),
    finalizeAssessment: vi.fn(),
    reopenAssessment: vi.fn(),
    deleteAssessment: vi.fn(),
  }),
  useAssessmentScores: () => ({
    scores: mocks.scores,
    loading: false,
    bulkEntry: mocks.bulkEntry,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/app/core/api/assessments', () => ({
  assessmentAPI: {
    getParticipationRoster: vi.fn(),
    markParticipation: vi.fn(),
    markMakeupCompleted: vi.fn(),
    exportPdf: vi.fn(),
  },
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

function assessment(evaluationType: 'NUMERIC' | 'RUBRIC' = 'NUMERIC'): AssessmentDetail {
  return {
    id: 41,
    name: 'Term score entry',
    status: AssessmentStatus.ACTIVE,
    cohort_subject: 12,
    evaluation_type: evaluationType,
    total_marks: 20,
    participation_mode: 'ROSTER',
    rubric_levels: evaluationType === 'RUBRIC'
      ? [{ id: 9, rubric_scale: 1, code: 'ME', label: 'Meets', description: '', numeric_value: 3, sequence: 1 }]
      : [],
    can_score: true,
    can_update: true,
    can_delete: false,
    can_activate: false,
    can_finalize: true,
    can_reopen: false,
  } as unknown as AssessmentDetail;
}

function score(): AssessmentScore {
  return {
    id: 91,
    assessment: 41,
    assessment_name: 'Term score entry',
    subject_name: 'Mathematics',
    student: 13,
    student_name: 'Learner One',
    student_admission: 'A-13',
    score: null,
    total_marks: 20,
    percentage: null,
    rubric_level: null,
    rubric_level_label: null,
    rubric_level_code: null,
    status: AssessmentScoreStatus.PENDING_REVIEW,
    status_display: 'Pending review',
    status_note: '',
    is_pending_review: true,
    comments: '',
    submitted_at: null,
    graded_at: '',
  } as AssessmentScore;
}

type State = ReturnType<typeof useAssessmentDetailPage>;
let latest: State | null = null;

function Consumer() {
  const state = useAssessmentDetailPage();
  useEffect(() => { latest = state; }, [state]);
  return createElement('assessment-draft-consumer');
}

function mount(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return create(createElement(QueryClientProvider, { client: queryClient }, createElement(Consumer)));
}

describe('assessment score durable draft integration', () => {
  beforeEach(() => {
    latest = null;
    mocks.assessment = assessment();
    mocks.scores = [score()];
    mocks.bulkEntry.mockReset();
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
  });

  afterEach(() => resetClassroomDraftStorageForTests());

  it('keeps edits made while the exact submitted snapshot is in flight', async () => {
    let resolveSave!: () => void;
    mocks.bulkEntry.mockReturnValue(new Promise<AssessmentScore[]>((resolve) => {
      resolveSave = () => resolve([score()]);
    }));
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = mount();
      await Promise.resolve();
    });
    await act(async () => latest!.handleScoreChange(13, 'score', 16));
    let saving!: Promise<void>;
    await act(async () => { saving = latest!.handleSaveScores(); });
    await act(async () => latest!.handleScoreChange(13, 'comments', 'Newer feedback'));
    await act(async () => {
      resolveSave();
      await saving;
    });

    expect(mocks.bulkEntry).toHaveBeenCalledWith(expect.objectContaining({
      assessment: 41,
      scores: [{ student_id: 13, score: 16 }],
    }));
    expect(latest!.draft[13]).toEqual({ comments: 'Newer feedback' });
    expect(latest!.draftProtection.hasChanges).toBe(true);
    await act(async () => renderer.unmount());
  });

  it('preserves null-versus-omitted semantics and status coupling', async () => {
    mocks.bulkEntry.mockResolvedValue([score()]);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = mount();
      await Promise.resolve();
    });
    await act(async () => latest!.handleScoreChange(13, 'status', AssessmentScoreStatus.ABSENT));
    await act(async () => { await latest!.handleSaveScores(); });
    expect(mocks.bulkEntry).toHaveBeenCalledWith(expect.objectContaining({
      assessment: 41,
      scores: [{ student_id: 13, score: null, status: AssessmentScoreStatus.ABSENT }],
    }));
    await act(async () => renderer.unmount());
  });

  it('marks a draft conflicted when assessment configuration invalidates its field', async () => {
    mocks.assessment = assessment('RUBRIC');
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = mount();
      await Promise.resolve();
    });
    await act(async () => latest!.handleScoreChange(13, 'rubric_level', 9));
    mocks.assessment = assessment('NUMERIC');
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      renderer.update(createElement(QueryClientProvider, { client: queryClient }, createElement(Consumer)));
    });
    expect(latest!.draft[13].rubric_level).toBe(9);
    expect(latest!.draftProtection.hasConflicts).toBe(true);
    await act(async () => renderer.unmount());
  });

  it('sends no score request until the exact operation can be persisted', async () => {
    const memory = createMemoryClassroomDraftStorage();
    let storageAvailable = false;
    setClassroomDraftStorageForTests({
      ...memory,
      save: async (...args) => {
        if (!storageAvailable) throw new Error('Device storage failed.');
        return memory.save(...args);
      },
    });
    mocks.bulkEntry.mockResolvedValue([score()]);
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = mount(); await Promise.resolve(); });
    await act(async () => latest!.handleScoreChange(13, 'score', 17));

    await act(async () => { await latest!.handleSaveScores(); });
    await act(async () => { await latest!.handleSaveScores(); });
    expect(mocks.bulkEntry).not.toHaveBeenCalled();
    expect(latest!.draftProtection.hasPendingOperation).toBe(true);

    storageAvailable = true;
    await act(async () => { await latest!.handleSaveScores(); });
    expect(mocks.bulkEntry).toHaveBeenCalledTimes(1);
    expect(mocks.bulkEntry).toHaveBeenCalledWith(expect.objectContaining({
      assessment: 41,
      expected_revision: 0,
      operation_id: expect.any(String),
      scores: [{ student_id: 13, score: 17 }],
    }));
    await act(async () => renderer.unmount());
  });

  it('restores and resolves the exact uncertain score operation after reload', async () => {
    mocks.bulkEntry.mockRejectedValueOnce({ request: {}, message: 'Network Error' });
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = mount(); await Promise.resolve(); });
    await act(async () => latest!.handleScoreChange(13, 'score', 18));
    await act(async () => { await latest!.handleSaveScores(); });
    const exact = mocks.bulkEntry.mock.calls[0][0];
    expect(latest!.draftProtection.hasPendingOperation).toBe(true);
    await act(async () => renderer.unmount());

    latest = null;
    mocks.bulkEntry.mockResolvedValue([score()]);
    await act(async () => { renderer = mount(); await Promise.resolve(); });
    await vi.waitFor(() => expect(latest!.draftProtection.hasPendingOperation).toBe(true));
    await act(async () => { await latest!.draftProtection.resolvePendingOperation(); });
    expect(mocks.bulkEntry.mock.calls[1][0]).toEqual(exact);
    expect(latest!.draftProtection.hasPendingOperation).toBe(false);
    await act(async () => renderer.unmount());
  });
});
