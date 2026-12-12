import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { ContentSequenceEditor } from './ContentSequenceEditor';
import type { SchemeContentSequenceEntry, SchemeSubjectStrandOption } from '@/app/core/types/schemes';

vi.mock('@/app/components/ui/Button', () => ({ Button: ({ children, ...props }: import('react').ButtonHTMLAttributes<HTMLButtonElement>) => createElement('button', props, children) }));
vi.mock('@/app/components/ui/Input', () => ({ Input: ({ label, ...props }: import('react').InputHTMLAttributes<HTMLInputElement> & { label: string }) => createElement('input', { ...props, 'aria-label': label }) }));
vi.mock('@/app/components/ui/Select', () => ({ Select: ({ label, options, ...props }: import('react').SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: Array<{ value: string | number; label: string }> }) => createElement('select', { ...props, 'aria-label': label }, options.map((item) => createElement('option', { value: item.value, key: String(item.value) }, item.label))) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const strands: SchemeSubjectStrandOption[] = [10, 11].map((grade) => ({ id: grade, name: 'Same strand title', source_grade: `grade${grade}`, sub_strands: [{ id: grade, name: 'Same topic title', sequence: 1 }] }));
const entries: SchemeContentSequenceEntry[] = [10, 11].map((grade) => ({ entry_id: `block-${grade}`, sub_strand_id: grade, estimated_lessons: grade === 10 ? 2 : 1, deferred: false, coverage_state: 'COVERAGE_UNKNOWN' }));

describe('teacher edits an adaptive content sequence', () => {
  it('shows overflow and preserves stable identity when ordering, allocating and deferring', async () => {
    const changed = vi.fn<(value: SchemeContentSequenceEntry[]) => void>();
    let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(ContentSequenceEditor, { strands, value: entries, capacity: 2, onChange: changed })); });
    expect(JSON.stringify(view.toJSON())).toContain('overflow');
    await act(async () => { view.root.findAllByType('button').find((item) => item.children.join('') === 'Move down')!.props.onClick(); });
    expect(changed.mock.lastCall![0].map((entry) => entry.entry_id)).toEqual(['block-11', 'block-10']);
    await act(async () => { view.root.findAllByType('input').find((item) => item.props.type === 'checkbox')!.props.onChange({ target: { checked: true } }); });
    expect(changed.mock.lastCall![0][0]).toMatchObject({ entry_id: 'block-10', sub_strand_id: 10, deferred: true });
    await act(async () => { view.root.findAllByType('input').find((item) => item.props['aria-label'] === 'Lessons for this content')!.props.onChange({ target: { value: '4' } }); });
    expect(changed.mock.lastCall![0][0]).toMatchObject({ entry_id: 'block-10', sub_strand_id: 10, estimated_lessons: 4 });
    await act(async () => view.unmount());
  });
  it('allows manual earlier content with no historical progress and preserves unknown coverage', async () => {
    const changed = vi.fn<(value: SchemeContentSequenceEntry[]) => void>();
    let view!: ReactTestRenderer;
    await act(async () => { view = create(createElement(ContentSequenceEditor, { strands, value: [], capacity: null, assistedPacing: true, onChange: changed })); });
    expect(JSON.stringify(view.toJSON())).toContain('grade10');
    expect(JSON.stringify(view.toJSON())).toContain('Capacity unknown');
    await act(async () => { view.root.findByType('select').props.onChange({ target: { value: '10' } }); });
    expect(changed.mock.lastCall![0][0]).toMatchObject({ sub_strand_id: 10, coverage_state: 'COVERAGE_UNKNOWN', origin: 'ADDITION' });
    expect(changed.mock.lastCall![0][0]).not.toHaveProperty('estimated_lessons');
    expect(changed.mock.lastCall![0][0].entry_id).toBeTruthy();
    await act(async () => view.unmount());
  });
});
