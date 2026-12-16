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
    const props: LessonPlanReferenceEditorProps = {
        cohortSubjectId: 34, plannedOutcomes: [scope], value: [reference], onChange,
        context: {
            cohort_subject: 34, curriculum_type: 'CBE', provider: 'cbc', ai_generation_available: false,
            supports_outcome_selection: true, supports_reference_alignment: true, manual_outcomes_allowed: false,
            outcome_source: 'cbc', reference_language: { resource_label: 'Resource', pages_label: 'Pages', chapter_label: 'Chapter', notes_label: 'Notes' },
            scheme_requirement: { applies: true, organization_enabled: true, assignment_enabled: true,
                required_teacher_id: null, required_teacher_name: '', scheme_exists: true, scheme_id: 1, source: 'cbc', message: '' },
        },
    };
    let view!: ReactTestRenderer;
    await act(async () => { view = create(<CbcReferencePagesEditor {...props} />); });
    expect(onChange).not.toHaveBeenCalled();
    expect(JSON.stringify(view.toJSON())).toContain('Data Representation');
    const confirm = view.root.findAllByType(Button).find((button) => button.props.children === 'Confirm pages support this scope');
    await act(async () => { confirm!.props.onClick(); });
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ resource_title: 'My book', chapter: 'Chapter 2', page_start: 4, page_end: 6, strand_id: 31, sub_strand_id: 105 })]);
    await act(async () => { view.unmount(); });
});
