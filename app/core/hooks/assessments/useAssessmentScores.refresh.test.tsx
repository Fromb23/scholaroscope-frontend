import { createElement, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAssessmentScores } from '@/app/core/hooks/useAssessments';
import type { AssessmentScore } from '@/app/core/types/assessment';

const mocks = vi.hoisted(() => ({
  getAll: vi.fn(),
  bulkEntry: vi.fn(),
}));

vi.mock('@/app/core/api/assessments', () => ({
  assessmentAPI: {},
  rubricScaleAPI: {},
  assessmentScoreAPI: {
    getAll: mocks.getAll,
    bulkEntry: mocks.bulkEntry,
  },
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

type State = ReturnType<typeof useAssessmentScores>;
let latest: State | null = null;

function Consumer() {
  const state = useAssessmentScores({ assessment: 4 });
  useEffect(() => { latest = state; }, [state]);
  return createElement('score-consumer');
}

describe('assessment score authoritative mutation boundary', () => {
  beforeEach(() => {
    latest = null;
    mocks.getAll.mockReset().mockResolvedValue([]);
    mocks.bulkEntry.mockReset();
  });

  it('does not report academic persistence as failed when dashboard refresh fails', async () => {
    const authoritative = [{ id: 9, student: 2, score: 18 }] as AssessmentScore[];
    mocks.bulkEntry.mockResolvedValue({ scores: authoritative });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValue(new Error('refresh failed'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(QueryClientProvider, { client: queryClient }, createElement(Consumer)));
      await Promise.resolve();
    });
    await expect(latest!.bulkEntry({ assessment: 4, scores: [{ student_id: 2, score: 18 }] })).resolves.toEqual({ scores: authoritative });
    await act(async () => renderer.unmount());
  });
});
