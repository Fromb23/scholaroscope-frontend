import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { SessionEvidenceRead } from './SessionEvidenceRead';
const state = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/plugins/cbc/hooks/useCBC', () => ({ useSessionEvidenceRead: () => state.value }));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
async function render(value: Record<string, unknown>) {
  state.value = value;
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<SessionEvidenceRead sessionId={80} completed />); });
  return view;
}
describe('lesson recorded evidence', () => {
  it('distinguishes loading, empty, failure and denied access', async () => {
    for (const [state, message] of [
      [{ isPending: true }, 'Loading recorded evidence'],
      [{ data: [] }, 'No evidence recorded for this lesson.'],
      [{ isError: true }, 'Recorded evidence could not be loaded.'],
      [{ isError: true, error: { response: { status: 403 } } }, 'You do not have access'],
    ] as const) {
      const view = await render(state);
      expect(JSON.stringify(view.toJSON())).toContain(message);
      if ('isError' in state) expect(JSON.stringify(view.toJSON())).not.toContain('No evidence recorded');
      await act(async () => view.unmount());
    }
  });
  it('reads exact learner and outcome records without write controls', async () => {
    const view = await render({ data: [{ id: 1, student_name: 'Amina', learning_outcome_code: 'READ', learning_outcome_description: 'Read a passage', evaluation_type_display: 'Rubric', rubric_level_label: 'Meeting expectations', numeric_score: null, narrative: 'Fluent', observed_at: '2026-12-11' }] });
    const text = JSON.stringify(view.toJSON());
    expect(text).toContain('View recorded evidence');
    expect(text).toContain('Amina');
    expect(text).toContain('Read a passage');
    expect(view.root.findAllByType('button')).toHaveLength(0);
    await act(async () => view.unmount());
  });
});
