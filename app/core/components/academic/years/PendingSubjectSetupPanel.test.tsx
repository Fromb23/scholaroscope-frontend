import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PendingSubjectSetupPanel } from './PendingSubjectSetupPanel';
import type { AcademicYear, PendingSubjectSetupPreview } from '@/app/core/types/academic';

const mocks = vi.hoisted(() => ({
  reloadPendingSubjectSetups: vi.fn(),
  previewPendingSubjectSetups: vi.fn(),
  completePendingSubjectSetups: vi.fn(),
}));

const pending: PendingSubjectSetupPreview = {
  preview_digest: 'pending-digest',
  summary: { pending: 1, available: 1, review_required: 0, resolved: 0, cancelled: 0 },
  items: [
    {
      id: 91,
      state: 'PENDING',
      transition_id: 5,
      transition_item_id: 6,
      source_cohort_subject_id: 7,
      source_cohort_name: 'Grade 10 North',
      source_subject_name: 'Theatre & Film',
      destination_cohort_id: 8,
      destination_cohort_name: 'Grade 11 North',
      canonical_snapshot: { subject_name: 'Theatre & Film', level: 'grade11' },
      is_compulsory: false,
      reviewed_learner_count: 2,
      reviewed_teacher_count: 1,
      availability: 'AVAILABLE',
      can_complete: true,
      effective_date: '2027-01-01',
      learner_outcomes: {
        eligible: [1, 2],
        already_enrolled: [],
        no_longer_in_destination: [],
        explicitly_removed: [],
      },
      teacher_outcomes: {
        eligible: [3],
        already_or_replacement_staffed: [],
        no_longer_eligible: [],
      },
      outcome: {},
    },
  ],
};

vi.mock('@/app/core/hooks/useAcademic', () => ({
  useAcademicYearTransition: () => ({
    ...mocks,
    pendingSubjectSetups: pending,
    loadingPendingSubjectSetups: false,
    refreshingPendingSubjectSetups: false,
    completingPendingSubjectSetups: false,
  }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const year = {
  id: 2,
  name: '2027',
  curriculum: 7,
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  is_current: false,
  current_eligibility: 'FUTURE',
  current_ineligibility_reason: null,
  can_set_current: false,
  transition_eligibility: { mode: 'FUTURE_PREPARATION', can_execute: true, reason: null, effective_date: '2027-01-01' },
  transition_progress: { count: 1, latest_transition_id: 5, latest_status: 'COMPLETED' },
  terms_count: 3,
  cohorts_count: 1,
  created_at: '',
  updated_at: '',
  deletion: { eligible: false, code: null, reason: null, removes: [], blockers: [] },
} satisfies AcademicYear;

function button(renderer: ReactTestRenderer, label: string) {
  return renderer.root.findAllByType('button').find((node) =>
    node.children.flat(Infinity).join('').includes(label),
  );
}

describe('PendingSubjectSetupPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.previewPendingSubjectSetups.mockResolvedValue(pending);
    mocks.completePendingSubjectSetups.mockResolvedValue({ outcomes: [], pending_subjects: pending });
    mocks.reloadPendingSubjectSetups.mockResolvedValue({ data: pending });
  });

  it('previews and explicitly confirms available completion without replaying progression', async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(<PendingSubjectSetupPanel destinationYear={year} />);
    });
    expect(renderer.root.findByType('a').props.href).toContain('/academic/subjects/catalogue');
    expect(renderer.toJSON()).toBeTruthy();

    await act(async () => {
      button(renderer, 'Preview available completion')?.props.onClick();
    });
    expect(mocks.previewPendingSubjectSetups).toHaveBeenCalledWith([91]);
    const confirmation = renderer.root.findByType('input');
    await act(async () => confirmation.props.onChange({ target: { checked: true } }));
    await act(async () => {
      button(renderer, 'Complete available setup')?.props.onClick();
    });
    expect(mocks.completePendingSubjectSetups).toHaveBeenCalledWith([91], 'pending-digest');
    expect(mocks.reloadPendingSubjectSetups).toHaveBeenCalled();
  });
});
