import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { CarryForwardSuggestions } from './CarryForwardSuggestions';
const state = vi.hoisted(() => ({ data: [] as unknown[], isLoading: false, isError: false, refetch: vi.fn() }));
vi.mock('@/app/core/hooks/useSchemes', () => ({ useSchemeSuggestions: () => state }));
vi.mock('@/app/components/ui/Button', () => ({ Button: ({ children, ...props }: import('react').ButtonHTMLAttributes<HTMLButtonElement>) => createElement('button', props, children) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
describe('optional historical work', () => {
  it('offers catalogue selection without a historical scheme', async () => {
    let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(CarryForwardSuggestions, { streamIds: [11], onAccept: vi.fn() })); });
    expect(JSON.stringify(view.toJSON())).toContain('No previous scheme found.');
    expect(view.root.findByType('a').props.href).toBe('#scheme-catalogue');
    await act(async () => view.unmount());
  });
  it('adds only explicitly selected historical content with source identity and destination stream', async () => {
    state.data = [{ source_scheme_id: 8, source_revision: 3, source_entry_id: 21, source_scheme_title: 'Previous work',
      sub_strand_id: 10, source_grade: 'grade10', coverage_state: 'PLANNED_DELIVERY_UNCONFIRMED',
      cohort_subject_id: 11, cohort_name: 'Current class', affected_learner_count: 20, follow_up_ids: [], explanation: 'Delivery unknown' }];
    const accepted = vi.fn(); let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(CarryForwardSuggestions, { streamIds: [11], onAccept: accepted })); });
    expect(accepted).not.toHaveBeenCalled();
    await act(async () => view.root.findByType('button').props.onClick());
    expect(accepted.mock.lastCall![0]).toMatchObject({ source_scheme_id: 8, source_revision: 3, source_entry_id: 21, sub_strand_id: 10, stream_ids: [11], coverage_state: 'PLANNED_DELIVERY_UNCONFIRMED' });
    await act(async () => view.unmount());
    state.data = [];
  });
});
