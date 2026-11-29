import { createElement, type ReactNode } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AcademicYearTransitionModal } from './AcademicYearTransitionModal';
import type {
  AcademicYear,
  AcademicYearTransitionPreview,
  AcademicYearTransitionResult,
} from '@/app/core/types/academic';

const mocks = vi.hoisted(() => ({
  previewTransition: vi.fn(),
  executeTransition: vi.fn(),
  resumeTransition: vi.fn(),
  reloadExistingTransitions: vi.fn(),
}));

vi.mock('@/app/core/hooks/useAcademic', () => ({
  useAcademicYearTransition: () => ({
    ...mocks,
    reviewing: false,
    executing: false,
    resuming: false,
    existingTransitions: [],
    loadingExistingTransitions: false,
    existingTransitionsError: null,
    reloadExistingTransitions: mocks.reloadExistingTransitions,
  }),
  useCohorts: () => ({ cohorts: [], loading: false }),
  useSubjects: () => ({
    subjects: [{ id: 70, name: 'Mathematics', code: 'MATH' }],
    loading: false,
  }),
}));

vi.mock('@/app/core/registry/cohortRolloverConfiguration', () => ({
  renderCohortRolloverConfiguration: () => null,
}));

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) =>
    createElement('a', { href }, children),
}));

vi.mock('@/app/components/ui/Modal', () => ({
  default: ({ children, title }: { children: ReactNode; title: string }) =>
    createElement('transition-modal', { title }, children),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const sourceYear = {
  id: 1,
  name: '2026',
  curriculum: 7,
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  is_current: true,
  current_eligibility: 'ELIGIBLE',
  current_ineligibility_reason: null,
  can_set_current: true,
  transition_eligibility: { mode: 'CURRENT_TRANSITION', can_execute: true, reason: null, effective_date: '2026-11-29' },
  transition_progress: { count: 0, latest_transition_id: null, latest_status: null },
  terms_count: 3,
  cohorts_count: 1,
  created_at: '',
  updated_at: '',
  deletion: { eligible: false, code: null, reason: null, removes: [], blockers: [] },
} satisfies AcademicYear;

const destinationYear = {
  ...sourceYear,
  id: 2,
  name: '2027',
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  is_current: false,
  current_eligibility: 'FUTURE',
  can_set_current: false,
  transition_eligibility: { mode: 'FUTURE_PREPARATION', can_execute: true, reason: null, effective_date: '2027-01-01' },
} satisfies AcademicYear;

function preview(ready: boolean): AcademicYearTransitionPreview {
  return {
    source_academic_year: { id: 1, name: '2026' },
    destination_academic_year: { id: 2, name: '2027', is_current: false, term_count: 3 },
    plan_digest: ready ? 'reviewed-digest' : 'blocked-digest',
    ready,
    mode: 'FUTURE_PREPARATION',
    effective_date: '2027-01-01',
    boundaries: {
      activates_destination_year: false,
      closes_source_year: false,
      changes_terms_or_calendar: false,
      copies_teaching_records: false,
      copied_records: ['cohort_structure'],
      historical_records_not_copied: ['attendance'],
    },
    items: [{
      item_key: 'cohort:10',
      kind: 'COHORT',
      position: 0,
      source_cohort: { id: 10, name: 'Grade 10 North 2026', level: 'grade10', stream: 'North' },
      destination: { level: 'grade11', stream: 'North', curriculum_configuration: {} },
      progression: { status: 'SUPPORTED', destination_level: 'grade11' },
      structure_carry: {
        decision: 'CARRY',
        creates_destination_structure: true,
        carries_compatible_subjects: true,
        reconciles_eligible_teachers: true,
        learner_decisions_independent: true,
      },
      curriculum_preview: { compatible_subjects: [{ subject_name: 'Mathematics' }], incompatible_subjects: [] },
      assignment_preview: {
        candidate_assignments: [{
          source_cohort_subject_id: 20,
          subject_name: 'Mathematics',
          teacher_id: 30,
          teacher_name: 'Teacher One',
        }],
        skipped_targets: [],
      },
      learners: [{
        student_id: 40,
        admission_number: 'A-40',
        name: 'Amina Learner',
        source_enrollment_id: 50,
        decision: ready ? 'PROMOTE' : null,
        eligible: true,
        reason: ready ? null : 'explicit_learner_decision_required',
      }],
      blocking_conflicts: ready ? [] : [{
        code: 'explicit_learner_decisions_required',
        message: 'Choose a decision for every learner.',
      }],
      confirm_subjects: false,
    }],
  };
}

const blockedResult: AcademicYearTransitionResult = {
  id: 90,
  status: 'BLOCKED',
  plan_digest: 'reviewed-digest',
  request_payload: { source_academic_year_id: 1, cohort_plans: [], intake_cohorts: [] },
  source_academic_year_id: 1,
  destination_academic_year_id: 2,
  created_at: '',
  updated_at: '',
  summary: { COMPLETED: 0, BLOCKED: 1, PENDING: 0, IN_PROGRESS: 0 },
  destination_eligibility: destinationYear.transition_eligibility,
  permitted_actions: { view_results: true, resume: true, fresh_review_required: false },
  items: [{
    id: 91,
    item_key: 'cohort:10',
    kind: 'COHORT',
    status: 'BLOCKED',
    source_cohort_id: 10,
    destination_cohort_id: null,
    plan: preview(true).items[0],
    result: {},
    error: { code: 'year_transition_item_failed', message: 'Temporary failure; retry is safe.', retryable: true },
  }],
};

function button(root: ReactTestInstance, label: string) {
  return root.findAllByType('button').find((node) => (
    node.children.flat(Infinity).join('').includes(label)
  ));
}

describe('AcademicYearTransitionModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.previewTransition
      .mockResolvedValueOnce(preview(false))
      .mockResolvedValueOnce(preview(true));
    mocks.executeTransition.mockResolvedValue(blockedResult);
    mocks.resumeTransition.mockResolvedValue({
      ...blockedResult,
      status: 'COMPLETED',
      items: [{ ...blockedResult.items[0], status: 'COMPLETED', error: {} }],
    });
    mocks.reloadExistingTransitions.mockResolvedValue({ data: { results: [] } });
  });

  it('reviews, requires learner decisions, confirms the reviewed digest, and resumes retryable items', async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(AcademicYearTransitionModal, {
        destinationYear,
        academicYears: [destinationYear, sourceYear],
        curriculumType: 'CBE',
        onClose: vi.fn(),
      }));
    });

    await act(async () => {
      button(renderer.root, 'Review transition')!.props.onClick();
    });
    expect(mocks.previewTransition).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByProps({ children: 'Choose a decision for every learner.' })).toHaveLength(1);
    expect(button(renderer.root, 'Confirm reviewed plan')!.props.disabled).toBe(true);

    const learnerDecision = renderer.root.findByProps({ 'aria-label': 'Decision for Amina Learner' });
    await act(async () => {
      learnerDecision.props.onChange({ target: { value: 'PROMOTE' } });
    });
    await act(async () => {
      button(renderer.root, 'Add intake cohort')!.props.onClick();
    });
    await act(async () => {
      renderer.root.findByProps({ 'aria-label': 'Intake 1 level' }).props.onChange({ target: { value: 'grade10' } });
      renderer.root.findByProps({ 'aria-label': 'Intake 1 stream' }).props.onChange({ target: { value: 'South' } });
      renderer.root.findByProps({ 'aria-label': 'Intake 1 subject Mathematics' }).props.onChange({ target: { checked: true } });
    });
    await act(async () => {
      button(renderer.root, 'Review updated plan')!.props.onClick();
    });
    expect(mocks.previewTransition).toHaveBeenCalledTimes(2);
    expect(button(renderer.root, 'Confirm reviewed plan')!.props.disabled).toBe(false);

    await act(async () => {
      button(renderer.root, 'Confirm reviewed plan')!.props.onClick();
    });
    expect(mocks.executeTransition).toHaveBeenCalledWith(expect.objectContaining({
      plan_digest: 'reviewed-digest',
      cohort_plans: [expect.objectContaining({
        source_cohort_id: 10,
        learner_decisions: [{ student_id: 40, decision: 'PROMOTE' }],
      })],
      intake_cohorts: [{ level: 'grade10', stream: 'South', subject_ids: [70] }],
    }));
    expect(button(renderer.root, 'Resume remaining items')).toBeDefined();

    await act(async () => {
      button(renderer.root, 'Resume remaining items')!.props.onClick();
    });
    expect(mocks.resumeTransition).toHaveBeenCalledWith(90);
    expect(renderer.root.findAll((node) => (
      node.type === 'h3' && node.children.flat(Infinity).join('') === 'Preparation result · completed'
    ))).toHaveLength(1);

    await act(async () => renderer.unmount());
  });

  it('shows empty-cohort structural carry and requires reviewed existing-destination teacher inheritance', async () => {
    const blocked = preview(false);
    blocked.items[0] = {
      ...blocked.items[0],
      destination: {
        ...blocked.items[0].destination!,
        destination_cohort_id: 77,
      },
      learners: [],
      assignment_preview: {
        candidate_assignments: [{
          source_cohort_subject_id: 20,
          destination_cohort_subject_id: 21,
          subject_name: 'Mathematics',
          teacher_id: 30,
          teacher_name: 'Teacher One',
          requires_explicit_review: true,
          approved: false,
          vacancy_state: 'AMBIGUOUS_LEGACY_HISTORY',
        }],
        destination_assignments: [{
          destination_cohort_subject_id: 21,
          subject_name: 'Mathematics',
          assignments: [],
          history_source: 'cambridge',
          history_sufficient: false,
        }],
        skipped_targets: [],
        review_required: true,
      },
      blocking_conflicts: [{
        code: 'destination_teacher_inheritance_review_required',
        message: 'Review and explicitly approve inheritance.',
      }],
    };
    blocked.ready = false;
    const ready = structuredClone(blocked);
    ready.ready = true;
    ready.plan_digest = 'empty-reviewed-digest';
    ready.items[0].blocking_conflicts = [];
    ready.items[0].assignment_preview!.review_required = false;
    ready.items[0].assignment_preview!.candidate_assignments[0].approved = true;
    mocks.previewTransition.mockReset();
    mocks.previewTransition.mockResolvedValueOnce(blocked).mockResolvedValueOnce(ready);

    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(AcademicYearTransitionModal, {
        destinationYear,
        academicYears: [destinationYear, sourceYear],
        curriculumType: 'CAMBRIDGE',
        onClose: vi.fn(),
      }));
    });
    await act(async () => button(renderer.root, 'Review transition')!.props.onClick());

    const carry = renderer.root.findByProps({ 'aria-label': 'Carry structure for Grade 10 North 2026' });
    expect(carry.props.checked).toBe(true);
    expect(renderer.root.findAll((node) => (
      node.type === 'p'
      && node.children.flat(Infinity).join('').includes('legacy history cannot prove')
    ))).toHaveLength(1);

    await act(async () => {
      renderer.root.findByProps({
        'aria-label': 'Confirm teacher inheritance for Grade 10 North 2026',
      }).props.onChange({ target: { checked: true } });
    });
    await act(async () => {
      renderer.root.findByProps({
        'aria-label': 'Reconcile existing destination for Grade 10 North 2026',
      }).props.onChange({ target: { checked: true } });
    });
    await act(async () => button(renderer.root, 'Review updated plan')!.props.onClick());

    expect(mocks.previewTransition).toHaveBeenLastCalledWith(expect.objectContaining({
      cohort_plans: [expect.objectContaining({
        source_cohort_id: 10,
        destination_cohort_id: 77,
        carry_structure: true,
        confirm_teacher_inheritance: true,
        reconcile_existing_rollover: true,
        learner_decisions: [],
      })],
    }));
    expect(button(renderer.root, 'Confirm reviewed plan')!.props.disabled).toBe(false);

    await act(async () => renderer.unmount());
  });
});
