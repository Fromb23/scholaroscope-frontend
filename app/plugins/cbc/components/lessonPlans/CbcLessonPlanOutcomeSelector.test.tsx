import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { CbcLessonPlanOutcomeSelector } from './CbcLessonPlanOutcomeSelector';
import { Select } from '@/app/components/ui/Select';
import type { LessonPlanCurriculumContext } from '@/app/core/types/lessonPlanCurriculum';

const catalogueState = vi.hoisted(() => ({ loading: false }));

vi.mock('@/app/plugins/cbc/hooks/useCbcLessonPlanOutcomes', () => ({
  useCbcLessonPlanOutcomes: () => ({ data: catalogueState.loading ? [] : [10, 11].flatMap((grade) => [0, 1000].map((offset) => ({
    outcome_id: grade + offset, code: `G${grade}`, text: 'Skill', is_operational_source: grade === 11,
    subject_profile: { id: grade, name: 'Computer Studies', level: `grade${grade}` },
    strand: { id: grade, name: 'Strand' }, sub_strand: { id: grade, name: 'Topic' },
  }))), isLoading: catalogueState.loading }),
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

it('keeps earlier-grade scheme content fixed for a later-grade class without expanding outcomes', async () => {
  const onChange = vi.fn();
  const allowed = { plugin: 'cbc', outcome_id: 10, code: 'G10', text: 'Skill', subject_profile_id: 10, strand_id: 10, sub_strand_id: 10, strand: 'Networking', sub_strand: 'Topologies' };
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<CbcLessonPlanOutcomeSelector cohortSubjectId={34} context={{ operational_subject_profile_ids: [11] } as LessonPlanCurriculumContext} value={[allowed]} entryConstraint={{ outcomes: [allowed] }} onChange={onChange} />); });
  expect(view.root.findAllByType(Select)).toHaveLength(0);
  expect(JSON.stringify(view.toJSON())).toContain('Topologies');
  expect(JSON.stringify(view.toJSON())).toContain('grade10');
  expect(onChange).not.toHaveBeenCalled();
  await act(async () => { view.update(<CbcLessonPlanOutcomeSelector cohortSubjectId={35} context={{ operational_subject_profile_ids: [11] } as LessonPlanCurriculumContext} value={[allowed]} entryConstraint={{ outcomes: [allowed] }} onChange={onChange} />); });
  expect(onChange).not.toHaveBeenCalled();
  await act(async () => { view.unmount(); });
});

it('limits multiple entry scopes to authorized outcome identities', async () => {
  const onChange = vi.fn();
  const allowed = [10, 11].map((id) => ({ plugin: 'cbc', outcome_id: id, code: 'x', text: 'Skill', subject_profile_id: id, strand_id: id, sub_strand_id: id, strand: 'Strand', sub_strand: 'Topic' }));
  let view!: ReactTestRenderer;
  await act(async () => { view = create(<CbcLessonPlanOutcomeSelector cohortSubjectId={34} context={{ operational_subject_profile_ids: [11] } as LessonPlanCurriculumContext} value={[allowed[0]]} entryConstraint={{ outcomes: allowed }} onChange={onChange} />); });
  expect(view.root.findAllByType(Select)[0].props.value).toBe(10);
  await act(async () => { view.root.findAllByType(Select)[2].props.onChange({ target: { value: '10' } }); });
  expect(onChange.mock.lastCall?.[0].map((item: { outcome_id: number }) => item.outcome_id)).toEqual([10]);
  await act(async () => { view.unmount(); });
});

it('keeps entry scope intact when the catalogue arrives after context and when it reloads', async () => {
  const onChange = vi.fn();
  const allowed = { plugin: 'cbc', outcome_id: 10, code: 'G10', text: 'Skill', subject_profile_id: 10, strand_id: 10, sub_strand_id: 10, strand: 'Networking', sub_strand: 'Topologies' };
  const render = () => <CbcLessonPlanOutcomeSelector cohortSubjectId={34} context={{ operational_subject_profile_ids: [11] } as LessonPlanCurriculumContext} value={[allowed]} entryConstraint={{ outcomes: [allowed] }} onChange={onChange} />;
  catalogueState.loading = true;
  let view!: ReactTestRenderer;
  await act(async () => { view = create(render()); });
  expect(onChange).not.toHaveBeenCalled();
  catalogueState.loading = false;
  await act(async () => { view.update(render()); });
  expect(onChange).not.toHaveBeenCalled();
  expect(JSON.stringify(view.toJSON())).toContain('grade10');
  catalogueState.loading = true;
  await act(async () => { view.update(render()); });
  expect(onChange).not.toHaveBeenCalled();
  await act(async () => { view.unmount(); });
  catalogueState.loading = false;
});
