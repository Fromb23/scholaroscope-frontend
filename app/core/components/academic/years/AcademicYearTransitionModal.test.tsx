import { createElement, type ReactNode } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AcademicYearTransitionModal,
  applyConfigurationToTransitionGroup,
} from './AcademicYearTransitionModal';
import type {
  AcademicYear,
  AcademicYearTransitionPreview,
  AcademicYearTransitionResult,
} from '@/app/core/types/academic';

const mocks = vi.hoisted(() => ({
  previewTransition: vi.fn(),
  reviewLearners: vi.fn(),
  executeTransition: vi.fn(),
  resumeTransition: vi.fn(),
  reloadExistingTransitions: vi.fn(),
  workspaceGeneration: 1,
  existingTransitions: [] as AcademicYearTransitionResult[],
}));

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/app/core/components/academic/years/PendingSubjectSetupPanel', () => ({ PendingSubjectSetupPanel: () => null }));
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) =>
    createElement('a', { href }, children),
}));

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({
    activeOrg: { id: 5 },
    user: { id: 1 },
    activeOperatingContext: 'ADMIN',
    workspaceGeneration: mocks.workspaceGeneration,
  }),
}));

vi.mock('@/app/core/hooks/useAcademic', () => ({
  useAcademicYearTransition: () => ({
    ...mocks,
    reviewing: false,
    reviewingLearners: false,
    executing: false,
    resuming: false,
    existingTransitions: mocks.existingTransitions,
    loadingExistingTransitions: false,
    existingTransitionsError: null,
  }),
  useCohorts: () => ({ cohorts: [], loading: false }),
  useSubjects: () => ({
    subjects: [{ id: 70, name: 'Mathematics', code: 'MATH' }],
    loading: false,
  }),
}));

vi.mock('@/app/core/hooks/useProtectedCommand', () => ({
  useProtectedCommand: () => ({
    submit: (createCommand: (operationId: string) => unknown) =>
      mocks.executeTransition(createCommand('test-operation-id')),
    resolvePendingOperation: vi.fn(),
    hasPendingOperation: false,
    storageState: 'idle',
  }),
}));

vi.mock('@/app/core/registry/cohortRolloverConfiguration', () => ({
  renderCohortRolloverConfiguration: () => null,
}));

vi.mock('@/app/components/ui/Modal', () => ({
  default: ({
    children,
    footer,
    title,
  }: {
    children: ReactNode;
    footer: ReactNode;
    title: string;
  }) =>
    createElement(
      'transition-modal',
      { title },
      children,
      createElement('modal-footer', null, footer),
    ),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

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
  transition_eligibility: {
    mode: 'CURRENT_TRANSITION',
    can_execute: true,
    reason: null,
    effective_date: '2026-11-29',
  },
  transition_progress: { count: 0, latest_transition_id: null, latest_status: null },
  terms_count: 3,
  cohorts_count: 2,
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
  transition_eligibility: {
    mode: 'FUTURE_PREPARATION',
    can_execute: true,
    reason: null,
    effective_date: '2027-01-01',
  },
} satisfies AcademicYear;

function preview(ready: boolean): AcademicYearTransitionPreview {
  const items: AcademicYearTransitionPreview['items'] = ['North', 'South'].map((stream, index) => ({
    item_key: `cohort:${10 + index}`,
    kind: 'COHORT',
    position: index,
    source_cohort: { id: 10 + index, name: `Grade 10 ${stream}`, level: 'grade10', stream },
    destination: { level: 'grade11', stream, curriculum_configuration: {} },
    progression: {
      status: 'SUPPORTED',
      destination_level: 'grade11',
      destination_level_label: 'Grade 11',
    },
    structure_carry: {
      decision: 'CARRY',
      creates_destination_structure: true,
      carries_compatible_subjects: true,
      reconciles_eligible_teachers: true,
      learner_decisions_independent: true,
    },
    curriculum_preview: {
      compatible_subjects: [{ subject_name: 'Mathematics' }],
      incompatible_subjects: [],
      configuration_resolution: {
        source_configuration: null,
        resolved_configuration: { pathway_id: 8, track_id: 9, combination_id: 10 },
        resolved_summary: {
          pathway_id: 8,
          pathway_code: 'STEM',
          pathway_name: 'STEM',
          track_id: 9,
          track_code: 'PURE',
          track_name: 'Pure Sciences',
          combination_id: 10,
          combination_code: '101',
          combination_name: 'Biology, Chemistry, Physics',
        },
        resolution_source: 'INHERITED',
        compatibility_status: 'COMPATIBLE',
        blockers: [],
      },
    },
    assignment_preview: {
      candidate_assignments: [],
      destination_assignments: [],
      skipped_targets: [],
    },
    learners: [],
    learner_summary: {
      total: index ? 3 : 2,
      resolved: ready ? (index ? 3 : 2) : 0,
      unresolved: ready ? 0 : index ? 3 : 2,
      decisions: {
        PROMOTE: ready ? (index ? 3 : 2) : 0,
        REPEAT: 0,
        COMPLETE: 0,
        EXIT: 0,
        EXCLUDE: 0,
      },
    },
    learner_default: {
      decision: ready ? 'PROMOTE' : null,
      source: ready ? 'GROUP' : null,
      exception_count: 0,
    },
    blocking_conflicts: ready
      ? []
      : [
          {
            code: 'explicit_learner_decisions_required',
            message: 'Choose a default or exception.',
          },
        ],
  }));
  return {
    source_academic_year: { id: 1, name: '2026' },
    destination_academic_year: { id: 2, name: '2027', is_current: false, term_count: 3 },
    plan_digest: ready ? 'reviewed-digest' : 'blocked-digest',
    ready,
    mode: 'FUTURE_PREPARATION',
    effective_date: '2027-01-01',
    summary: {
      cohorts: {
        carried: 2,
        not_carried: 0,
        intake: 0,
        existing_intake: 0,
        created: 2,
        reconciled: 0,
        skipped: 0,
      },
      learners: {
        PROMOTE: ready ? 5 : 0,
        REPEAT: 0,
        COMPLETE: 0,
        EXIT: 0,
        EXCLUDE: 0,
        total: ready ? 5 : 0,
        unresolved: ready ? 0 : 5,
      },
      teachers: { proposed: 0, preserved: 0, skipped: 0 },
      blocking_conflicts: ready ? 0 : 2,
    },
    boundaries: {
      activates_destination_year: false,
      closes_source_year: false,
      changes_terms_or_calendar: false,
      copies_teaching_records: false,
      copied_records: ['cohort_structure'],
      historical_records_not_copied: ['attendance'],
    },
    items,
  };
}

function button(root: ReactTestInstance, label: string) {
  return root
    .findAllByType('button')
    .find((node) => node.children.flat(Infinity).join('').includes(label));
}

async function renderModal() {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      createElement(AcademicYearTransitionModal, {
        destinationYear,
        academicYears: [destinationYear, sourceYear],
        curriculumType: 'CBE',
        onClose: vi.fn(),
      }),
    );
  });
  return renderer;
}

describe('AcademicYearTransitionModal bulk defaults and exceptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.workspaceGeneration = 1;
    mocks.existingTransitions = [];
    mocks.previewTransition.mockResolvedValue(preview(false));
    mocks.reviewLearners.mockResolvedValue({
      count: 1,
      page: 1,
      page_size: 25,
      next_page: null,
      previous_page: null,
      plan_digest: 'reviewed-digest',
      results: [
        {
          student_id: 40,
          admission_number: 'A-40',
          name: 'Amina Learner',
          source_enrollment_id: 50,
          decision: 'PROMOTE',
          eligible: true,
          reason: null,
          source_cohort: preview(true).items[0].source_cohort!,
          default_decision: 'PROMOTE',
          is_exception: false,
        },
      ],
    });
    mocks.reloadExistingTransitions.mockResolvedValue({ data: { results: [] } });
  });

  it('applies group configuration without overwriting manual cohort overrides', () => {
    const items = preview(false).items;
    const request = {
      source_academic_year_id: 1,
      cohort_plans: [
        {
          source_cohort_id: 10,
          destination_level: 'grade11',
          destination_stream: 'North',
          destination_cohort_id: 99,
          curriculum_configuration: { pathway_id: 8 },
          learner_decisions: [{ student_id: 40, decision: 'REPEAT' as const }],
        },
      ],
    };

    const updated = applyConfigurationToTransitionGroup(request, items, {
      pathwayId: '12',
      trackId: '',
      combinationId: '',
    });

    expect(updated.cohort_plans).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source_cohort_id: 10,
          destination_cohort_id: 99,
          curriculum_configuration: { pathway_id: 8 },
          learner_decisions: [{ student_id: 40, decision: 'REPEAT' }],
        }),
        expect.objectContaining({
          source_cohort_id: 11,
          curriculum_configuration: { pathway_id: 12 },
        }),
      ]),
    );
  });

  it('applies one grade-level promotion default across streams and does not render every learner', async () => {
    const renderer = await renderModal();
    expect(mocks.previewTransition).toHaveBeenCalledTimes(1);
    expect(renderer.root.findAllByProps({ 'aria-label': /Decision for/ })).toHaveLength(0);
    expect(
      renderer.root.findAll(
        (node) =>
          node.children.flat(Infinity).join('').includes('Pathway inherited: STEM') &&
          node.type === 'span',
      ),
    ).not.toHaveLength(0);
    expect(button(renderer.root, 'Change')).toBeDefined();

    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Continue to exceptions')!.props.onClick());

    expect(mocks.previewTransition).toHaveBeenLastCalledWith(
      expect.objectContaining({
        group_defaults: [{ source_cohort_ids: [10, 11], decision: 'PROMOTE' }],
      }),
    );
    expect(renderer.root.findAllByProps({ 'aria-label': 'Search learners' })).toHaveLength(1);
    await act(async () => renderer.unmount());
  });

  it('shows permitted ICT as pending registration across pathways without an omission request', async () => {
    const refreshed = preview(true);
    refreshed.items[0].curriculum_preview!.pending_registration_subjects = [
      {
        cohort_subject_id: 70,
        subject_name: 'Information and Communication Technology (ICT)',
        destination_subject_profile_id: 71,
        outcome: 'PENDING_REGISTRATION',
        reason: 'destination_organization_subject_registration_required',
        policy_category: 'COMMON_PROVISION',
        policy_label: 'ICT Skills — provided across pathways',
      },
    ];
    refreshed.items[0].confirm_subjects = true;
    mocks.previewTransition.mockResolvedValueOnce(refreshed);
    const renderer = await renderModal();
    await act(async () => button(renderer.root, 'Inspect streams')!.props.onClick());
    expect(JSON.stringify(renderer.toJSON())).toContain('ICT Skills — provided across pathways');
    expect(refreshed.items[0].curriculum_preview!.incompatible_subjects).toEqual([]);
    expect(mocks.executeTransition).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

  it('marks counts stale after promotion until the selected default is reviewed', async () => {
    const renderer = await renderModal();
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    expect(button(renderer.root, 'Review changes')).toBeDefined();
    expect(renderer.root.findAllByType('dd')).toHaveLength(0);
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Review changes')!.props.onClick());
    expect(mocks.previewTransition).toHaveBeenLastCalledWith(
      expect.objectContaining({
        group_defaults: [{ source_cohort_ids: [10, 11], decision: 'PROMOTE' }],
      }),
    );
    expect(renderer.root.findAllByType('dd')).not.toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  it('keeps the newest review when an older response arrives later', async () => {
    const renderer = await renderModal();
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    let finishOlder!: (value: AcademicYearTransitionPreview) => void;
    mocks.previewTransition.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOlder = resolve;
        }),
    );
    await act(async () => {
      void button(renderer.root, 'Review changes')!.props.onClick();
    });
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Review changes')!.props.onClick());
    expect(JSON.stringify(renderer.toJSON())).toContain('5');
    await act(async () => finishOlder(preview(false)));
    expect(JSON.stringify(renderer.toJSON())).not.toContain(
      'You changed the plan. Review changes to update the summary.',
    );
    expect(button(renderer.root, 'Continue to exceptions')).toBeDefined();
    await act(async () => renderer.unmount());
  });

  it('rejects a review response after the workspace generation changes', async () => {
    const renderer = await renderModal();
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    let finishReview!: (value: AcademicYearTransitionPreview) => void;
    mocks.previewTransition.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishReview = resolve;
        }),
    );
    await act(async () => {
      void button(renderer.root, 'Review changes')!.props.onClick();
    });
    mocks.workspaceGeneration = 2;
    await act(async () =>
      renderer.update(
        createElement(AcademicYearTransitionModal, {
          destinationYear,
          academicYears: [destinationYear, sourceYear],
          curriculumType: 'CBE',
          onClose: vi.fn(),
        }),
      ),
    );
    await act(async () => finishReview(preview(true)));
    expect(JSON.stringify(renderer.toJSON())).not.toContain(
      'You changed the plan. Review changes to update the summary.',
    );
    expect(button(renderer.root, 'Apply promotion to 5 eligible learners')).toBeDefined();
    expect(button(renderer.root, 'Continue to exceptions')).toBeDefined();
    await act(async () => renderer.unmount());
  });

  it('preserves the edited default and disables execution after a failed review', async () => {
    const renderer = await renderModal();
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    mocks.previewTransition.mockRejectedValueOnce(new Error('Review failed'));
    await act(async () => button(renderer.root, 'Review changes')!.props.onClick());
    expect(JSON.stringify(renderer.toJSON())).toContain(
      'You changed the plan. Review changes to update the summary.',
    );
    expect(button(renderer.root, 'Review changes')).toBeDefined();
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Review changes')!.props.onClick());
    expect(mocks.previewTransition).toHaveBeenLastCalledWith(
      expect.objectContaining({
        group_defaults: [{ source_cohort_ids: [10, 11], decision: 'PROMOTE' }],
      }),
    );
    await act(async () => renderer.unmount());
  });

  it('groups repeated issues and opens the affected subject controls', async () => {
    const blocked = preview(true);
    blocked.ready = false;
    blocked.summary.blocking_conflicts = 2;
    blocked.items.forEach((item) => {
      item.blocking_conflicts = [
        {
          code: 'rollover_curriculum_policy_review_required',
          message: 'Curriculum setup requires review for the affected subjects.',
        },
      ];
    });
    mocks.previewTransition.mockResolvedValueOnce(blocked);
    const renderer = await renderModal();
    mocks.previewTransition.mockResolvedValueOnce(blocked);
    await act(async () => button(renderer.root, 'Continue to exceptions')!.props.onClick());
    expect(
      renderer.root
        .findAllByType('button')
        .filter((node) => node.children.flat(Infinity).join('').includes('Open affected controls')),
    ).toHaveLength(1);
    const focus = vi.fn();
    const scrollIntoView = vi.fn();
    const getElementById = vi.fn(() => ({ focus, scrollIntoView }));
    vi.stubGlobal('document', { getElementById });
    vi.stubGlobal('window', { requestAnimationFrame: (callback: () => void) => callback() });
    await act(async () => button(renderer.root, 'Open affected controls')!.props.onClick());
    expect(getElementById).toHaveBeenCalledWith('subject-review-10');
    expect(scrollIntoView).toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    vi.unstubAllGlobals();
    await act(async () => renderer.unmount());
  });

  it('shows unresolved subject names and actionable reasons separately from pending setup', async () => {
    const unresolved = preview(false);
    unresolved.items[0].curriculum_preview!.incompatible_subjects = [
      {
        cohort_subject_id: 80,
        subject_name: 'Essential Mathematics',
        outcome: 'NEEDS_REVIEW',
        reason: 'destination_subject_counterpart_not_found',
        message:
          'No authoritative destination-grade counterpart was found. Curriculum review is required.',
      },
    ];
    mocks.previewTransition.mockResolvedValueOnce(unresolved);

    const renderer = await renderModal();
    await act(async () => button(renderer.root, 'Inspect streams')!.props.onClick());
    const rendered = JSON.stringify(renderer.toJSON());

    expect(rendered).toContain('Essential Mathematics');
    expect(rendered).toContain('No authoritative destination-grade counterpart was found');
    expect(rendered).toContain('Subjects requiring curriculum review');
    expect(rendered).not.toContain('still need workspace registration');
    await act(async () => renderer.unmount());
  });

  it('keeps an individual exception through a later bulk action and removal restores the default', async () => {
    const renderer = await renderModal();
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Continue to exceptions')!.props.onClick());
    await act(async () => button(renderer.root, 'Review learners')!.props.onClick());
    const decision = renderer.root.findByProps({
      'aria-label': 'Exception decision for Amina Learner',
    });
    await act(async () => decision.props.onChange({ target: { value: 'REPEAT' } }));
    await act(async () => button(renderer.root, 'Add exception')!.props.onClick());

    await act(async () => button(renderer.root, 'Back')!.props.onClick());
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Continue to exceptions')!.props.onClick());
    expect(mocks.previewTransition).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cohort_plans: [
          expect.objectContaining({ learner_decisions: [{ student_id: 40, decision: 'REPEAT' }] }),
        ],
      }),
    );

    await act(async () => button(renderer.root, 'Remove')!.props.onClick());
    mocks.previewTransition.mockResolvedValueOnce(preview(true));
    await act(async () => button(renderer.root, 'Continue to confirmation')!.props.onClick());
    expect(mocks.previewTransition).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cohort_plans: [expect.objectContaining({ learner_decisions: [] })],
      }),
    );
    expect(JSON.stringify(mocks.previewTransition.mock.calls.at(-1)?.[0])).not.toContain(
      'curriculum_configuration',
    );
    await act(async () => renderer.unmount());
  });

  it('requires intake and final confirmation and submits only the fresh reviewed digest', async () => {
    const renderer = await renderModal();
    await act(async () => button(renderer.root, 'Adjust streams')!.props.onClick());
    expect(button(renderer.root, 'Continue to exceptions')!.props.disabled).toBe(true);
    const intakeConfirmation = renderer.root
      .findAllByType('input')
      .find(
        (node) =>
          node.props.type === 'checkbox' &&
          String(node.parent?.children.flat(Infinity).join('')).includes('Confirm creation'),
      )!;
    await act(async () => intakeConfirmation.props.onChange({ target: { checked: true } }));
    await act(async () =>
      button(renderer.root, 'Apply promotion to 5 eligible learners')!.props.onClick(),
    );
    mocks.previewTransition.mockResolvedValue(preview(true));
    await act(async () => button(renderer.root, 'Continue to exceptions')!.props.onClick());
    await act(async () => button(renderer.root, 'Continue to confirmation')!.props.onClick());
    expect(button(renderer.root, 'Execute year transition')!.props.disabled).toBe(true);
    const finalConfirmation = renderer.root
      .findAllByType('input')
      .find(
        (node) =>
          node.props.type === 'checkbox' &&
          String(node.parent?.children.flat(Infinity).join('')).includes('I confirm this reviewed'),
      )!;
    await act(async () => finalConfirmation.props.onChange({ target: { checked: true } }));
    expect(button(renderer.root, 'Execute year transition')!.props.disabled).toBe(false);
    await act(async () => button(renderer.root, 'Execute year transition')!.props.onClick());
    expect(mocks.executeTransition).toHaveBeenCalledWith(
      expect.objectContaining({
        operation_id: 'test-operation-id',
        expected_revision: 'reviewed-digest',
        plan_digest: 'reviewed-digest',
      }),
    );
    await act(async () => renderer.unmount());
  });
  it.each(['close', 'workspace', 'complete'])(
    'polls accepted work and stops at %s',
    async (boundary) => {
      vi.useFakeTimers();
      const accepted = {
        id: 91,
        status: 'PENDING',
        request_payload: { source_academic_year_id: 1 },
        items: [],
        summary: { PENDING: 1, IN_PROGRESS: 0, COMPLETED: 0, BLOCKED: 0 },
        permitted_actions: { resume: true, fresh_review_required: false, view_results: true },
        subject_readiness: {
          status: 'READY',
          pending_count: 0,
          resolved_count: 0,
          cancelled_count: 0,
          items: [],
        },
      } as unknown as AcademicYearTransitionResult;
      mocks.existingTransitions = [accepted];
      mocks.reloadExistingTransitions.mockResolvedValue({ data: { results: [accepted] } });
      const renderer = await renderModal();
      expect(JSON.stringify(renderer.toJSON())).toContain(
        'Accepted. Remaining cohorts are being processed.',
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1500);
      });
      expect(mocks.reloadExistingTransitions).toHaveBeenCalledTimes(1);
      if (boundary === 'complete') {
        mocks.reloadExistingTransitions.mockResolvedValue({
          data: { results: [{ ...accepted, status: 'COMPLETED' }] },
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(2250);
        });
      } else if (boundary === 'workspace') {
        mocks.workspaceGeneration += 1;
        mocks.existingTransitions = [];
        await act(async () =>
          renderer.update(
            createElement(AcademicYearTransitionModal, {
              destinationYear,
              academicYears: [destinationYear, sourceYear],
              curriculumType: 'CBE',
              onClose: vi.fn(),
            }),
          ),
        );
      } else {
        await act(async () => renderer.unmount());
      }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30000);
      });
      expect(mocks.reloadExistingTransitions).toHaveBeenCalledTimes(
        boundary === 'complete' ? 2 : 1,
      );
      if (boundary !== 'close') await act(async () => renderer.unmount());
      vi.useRealTimers();
    },
  );
});
