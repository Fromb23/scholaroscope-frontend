import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { Button } from '@/app/components/ui/Button';
import { CbcReferencePagesEditor } from './CbcReferencePagesEditor';
import type { LessonPlanReferenceEditorProps } from '@/app/core/types/lessonPlanCurriculum';
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
it('preserves incompatible references until the teacher explicitly confirms their scope', async () => {
    const onChange = vi.fn();
    const reference = { resource_title: 'My book', chapter: 'Chapter 2', page_start: 4, page_end: 6, strand_id: 178, sub_strand_id: 822, sub_strand_name: 'Data Representation' };
    const scope = { plugin: 'cbc', outcome_id: 571, code: '', text: '', strand_id: 31, sub_strand_id: 105, subject_profile_id: 8, strand: 'Networking', sub_strand: 'Topologies' };
    let view!: ReactTestRenderer;
    await act(async () => { view = create(<CbcReferencePagesEditor {...{ cohortSubjectId: 34, context: {}, plannedOutcomes: [scope], value: [reference], onChange } as LessonPlanReferenceEditorProps} />); });
    expect(onChange).not.toHaveBeenCalled();
    expect(JSON.stringify(view.toJSON())).toContain('Data Representation');
    const confirm = view.root.findAllByType(Button).find((button) => button.props.children === 'Confirm pages support this scope');
    await act(async () => { confirm!.props.onClick(); });
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ resource_title: 'My book', chapter: 'Chapter 2', page_start: 4, page_end: 6, strand_id: 31, sub_strand_id: 105 })]);
    await act(async () => { view.unmount(); });
});
