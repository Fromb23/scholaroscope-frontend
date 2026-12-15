import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import type { SchemeOfWork } from '@/app/core/types/schemes';
import { SchemeReviewPanel } from './SchemeReviewPanel';
const submit = vi.hoisted(() => vi.fn(async (build: (id: string) => unknown) => build('review-operation')));
vi.mock('@/app/core/hooks/useSchemes', () => ({
  useSchemeCapacityReview: () => ({ refetch: async () => ({ data: undefined }) }),
  useSchemeReview: () => ({ submit }), useSchemeVersions: () => ({ data: [] }), useSchemeSubjectStrands: () => ({ strands: [] }),
}));
vi.mock('./CarryForwardSuggestions', () => ({ CarryForwardSuggestions: () => null }));
vi.mock('./ContentSequenceEditor', () => ({ ContentSequenceEditor: ({ onChange }: { onChange: (value: unknown[]) => void }) => createElement('button', { onClick: () => onChange([{ entry_id: 'replacement', sub_strand_id: 11 }]) }, 'Choose replacement') }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it('previews protected entries and submits only selected slots after explicit review', async () => {
  const scheme = { id: 1, revision: 3, can_edit: true, applications: [], entries: [
    { id: 10, can_regenerate: false, sub_strand: 'Delivered earlier content' },
    { id: 11, can_regenerate: true, sub_strand: 'Upcoming content' },
  ] } as unknown as SchemeOfWork;
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeReviewPanel, { scheme, onChanged: async () => {} })); });
  const button = (text: string) => view.root.findAllByType('button').find((row) => row.children.join('') === text)!;
  await act(async () => { button('Review content sequence').props.onClick(); });
  expect(view.root.findAllByType('input')[0].props.disabled).toBe(true);
  expect(button('Save reviewed sequence').props.disabled).toBe(true);
  await act(async () => { view.root.findAllByType('input')[1].props.onChange({ target: { checked: true } }); });
  await act(async () => { button('Choose replacement').props.onClick(); });
  expect(view.root.findAllByType('p').some((row) => row.children.join('').includes('1 entries remain unchanged'))).toBe(true);
  await act(async () => { view.root.findAllByType('input')[2].props.onChange({ target: { checked: true } }); });
  await act(async () => { button('Save reviewed sequence').props.onClick(); });
  expect(await submit.mock.results[0].value).toMatchObject({ expected_revision: 3, entry_ids: [11], action: 'adapt' });
  await act(async () => view.unmount());
});

it('keeps formal approval hidden from an editor without approval capability', async () => {
  let view!: ReactTestRenderer;
  await act(async () => { view = create(createElement(SchemeReviewPanel, { scheme: { id: 1, revision: 0, can_edit: true, applications: [] } as unknown as SchemeOfWork, onChanged: async () => {} })); });
  expect(view.root.findAllByType('button').some((item) => item.children.join('').includes('Approve reviewed'))).toBe(false);
  expect(view.root.findAllByType('button').some((item) => item.children.join('') === 'Review content sequence')).toBe(true);
  await act(async () => view.unmount());
});
