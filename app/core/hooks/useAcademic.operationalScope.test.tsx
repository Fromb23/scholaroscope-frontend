import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { useCohorts } from './useAcademic';

const mocks = vi.hoisted(() => ({
  org: 7, actor: 11, generation: 1, getAll: vi.fn(),
}));
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({
  activeOrg: { id: mocks.org }, user: { id: mocks.actor },
  activeOperatingContext: 'WORKSPACE_MANAGEMENT', workspaceGeneration: mocks.generation,
}) }));
vi.mock('@/app/context/OrganizationContext', () => ({ useOrganizationContext: () => ({ organizationId: mocks.org }) }));
vi.mock('@/app/core/hooks/useInstructorCohortAccess', () => ({ useInstructorCohortAccess: () => ({
  cohortIdsKey: '', hasTeachingProjection: false, hasManagementProjection: true,
}) }));
vi.mock('@/app/core/api/academic', () => ({
  cohortAPI: { getAll: mocks.getAll }, academicYearAPI: {}, academicLifecycleAPI: {},
  termAPI: {}, termCalendarEventAPI: {}, curriculumAPI: {}, subjectAPI: {},
  cohortSubjectAPI: {}, learnerSubjectOptionsAPI: {},
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('operational class query lifecycle', () => {
  it('keeps options scoped to the requested year and rejects old workspace responses', async () => {
    mocks.org = 7; mocks.actor = 11; mocks.generation = 1;
    let resolveOld!: (value: unknown) => void;
    mocks.getAll.mockReset().mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValue([{ id: 202, academic_year: 18 }]);
    let latest!: ReturnType<typeof useCohorts>;
    function Consumer({ year }: { year: number }) {
      latest = useCohorts({ academic_year: year, scope: 'all' });
      return null;
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = (year: number) => createElement(QueryClientProvider, { client }, createElement(Consumer, { year }));
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(tree(14)); });
    expect(mocks.getAll).toHaveBeenCalledWith({ academic_year: 14, scope: 'all' });
    mocks.org = 8; mocks.actor = 12; mocks.generation = 2;
    await act(async () => { renderer.update(tree(18)); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(latest.cohorts.map(row => row.id)).toEqual([202]);
    await act(async () => { resolveOld([{ id: 101, academic_year: 14 }]); await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(latest.cohorts.map(row => row.id)).toEqual([202]);
    expect(mocks.getAll).toHaveBeenLastCalledWith({ academic_year: 18, scope: 'all' });
    await act(async () => renderer.unmount());
    client.clear();
  });
});
