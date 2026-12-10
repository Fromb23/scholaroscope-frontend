import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { CbcAssessmentObjectiveSelector } from './CbcAssessmentObjectiveSelector';
import { Select } from '@/app/components/ui/Select';

vi.mock('@/app/plugins/cbc/hooks/useCbcLessonPlanOutcomes', () => ({
  useCbcLessonPlanOutcomes: () => ({ data: [
    { outcome_id: 10, code: 'G10', text: 'Earlier skill', is_operational_source: false,
      subject_profile: { id: 1, name: 'Computing', level: 'grade10' },
      strand: { id: 1, name: 'Skills' }, sub_strand: { id: 1, name: 'Earlier' } },
    { outcome_id: 11, code: 'G11', text: 'Current skill', is_operational_source: true,
      subject_profile: { id: 2, name: 'Computing', level: 'grade11' },
      strand: { id: 2, name: 'Skills' }, sub_strand: { id: 2, name: 'Current' } },
  ], isLoading: false }),
}));
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('explicit curriculum source selection', () => {
  it('defaults to the destination grade, permits an original earlier outcome, and resets on class change', async () => {
    const onChange = vi.fn();
    const value = { source: null, provider: null, referenceId: null, text: '' };
    let view!: ReactTestRenderer;
    await act(async () => { view = create(<CbcAssessmentObjectiveSelector cohortSubjectId={21} value={value} onChange={onChange} />); });
    expect(view.root.findByType(Select).props.value).toBe(2);
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => { view.root.findByType(Select).props.onChange({ target: { value: '1' } }); });
    const buttons = view.root.findAllByType('button');
    expect(buttons).toHaveLength(1);
    await act(async () => { buttons[0].props.onClick(); });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ provider: 'cbc', referenceId: '10' }));
    await act(async () => { view.update(<CbcAssessmentObjectiveSelector cohortSubjectId={22} value={value} onChange={onChange} />); });
    expect(view.root.findByType(Select).props.value).toBe(2);
    expect(onChange).toHaveBeenLastCalledWith(value);
    await act(async () => { view.unmount(); });
  });
});
