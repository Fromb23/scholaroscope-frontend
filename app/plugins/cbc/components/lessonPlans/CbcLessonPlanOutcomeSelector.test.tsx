import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { CbcLessonPlanOutcomeSelector } from './CbcLessonPlanOutcomeSelector';
import { Select } from '@/app/components/ui/Select';
import type { LessonPlanCurriculumContext } from '@/app/core/types/lessonPlanCurriculum';

vi.mock('@/app/plugins/cbc/hooks/useCbcLessonPlanOutcomes', () => ({
  useCbcLessonPlanOutcomes: () => ({ data: [10, 11].map((grade) => ({
    outcome_id: grade, code: `G${grade}`, text: 'Skill', is_operational_source: grade === 11,
    subject_profile: { id: grade, name: 'Computer Studies', level: `grade${grade}` },
    strand: { id: grade, name: 'Strand' }, sub_strand: { id: grade, name: 'Topic' },
  })), isLoading: false }),
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('defaults to current content and clears incompatible scope on an earlier source selection', async () => {
  const onChange = vi.fn();
  const context = { operational_subject_profile_ids: [11] } as LessonPlanCurriculumContext;
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<CbcLessonPlanOutcomeSelector cohortSubjectId={20} context={context} value={[]} onChange={onChange} />); });
  expect(view.root.findAllByType(Select)[0].props.value).toBe(11);
  expect(onChange).not.toHaveBeenCalled();
  await act(async () => { view.root.findAllByType(Select)[1].props.onChange({ target: { value: '11' } }); });
  await act(async () => { view.root.findAllByType(Select)[0].props.onChange({ target: { value: '10' } }); });
  const selectors = view.root.findAllByType(Select);
  expect(selectors[0].props.value).toBe(10);
  expect(selectors[0].props.options[0].label).toContain('Earlier-grade content');
  expect(selectors[1].props.value).toBe('');
  expect(selectors[2].props.value).toBe('');
  expect(onChange).toHaveBeenLastCalledWith([]);
  await act(async () => { view.unmount(); });
});
