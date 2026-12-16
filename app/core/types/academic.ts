// ============================================================================
// app/types/academic.ts - Updated Academic Types
// ============================================================================

import type { StudentSummary } from './student';
import type {
  CbcCohortProfileSummary,
  CbcSubjectCategory,
} from '@/app/core/types/curriculumExtensions';

export interface ListQueryParams {
  organization?: number;
  is_active?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export type AcademicSetupStepKey =
  | 'CURRICULUM'
  | 'ACADEMIC_YEAR'
  | 'TERMS'
  | 'SUBJECTS'
  | 'COHORTS'
  | 'SCHEMES_OF_WORK';

export type AcademicSetupStepStatus = 'complete' | 'current' | 'locked' | 'pending';

export interface AcademicSetupAction {
  label: string;
  href: string;
}

export interface AcademicSetupStep {
  key: AcademicSetupStepKey;
  label: string;
  status: AcademicSetupStepStatus;
  available?: boolean;
  href: string;
  description: string;
  locked_reason?: string | null;
}

export interface AcademicSetupStatus {
  complete: boolean;
  current_step: AcademicSetupStepKey | null;
  current_step_label: string | null;
  current_step_description: string | null;
  next_action: AcademicSetupAction;
  steps: AcademicSetupStep[];
  locked_until_complete: string[];
  has_active_curriculum: boolean;
  has_current_academic_year: boolean;
  has_terms_for_current_academic_year: boolean;
  has_active_current_term: boolean;
  has_active_or_configured_term: boolean;
  is_established_workspace: boolean;
  initial_onboarding_completed_at?: string | null;
  requires_configuration_repair?: boolean;
  configuration_repair_reasons?: string[];
  current_term_availability:
    | 'ACTIVE'
    | 'CONFIGURED_NOT_ACTIVE'
    | 'NO_ACTIVE_TERM'
    | 'NOT_CONFIGURED';
  requires_next_term_setup: boolean;
  has_subjects: boolean;
  has_cohorts_for_current_academic_year: boolean;
  has_operational_cohorts_for_current_academic_year?: boolean;
  valid_current_year_cohort_subject_count?: number;
  invalid_current_year_cohort_subject_count?: number;
  scheme_first_required?: boolean;
  has_required_schemes?: boolean;
  missing_required_scheme_count?: number;
  required_scheme_count?: number;
  generated_required_scheme_count?: number;
  current_academic_year_id: number | null;
  counts: {
    curricula: number;
    academic_years: number;
    terms: number;
    subjects: number;
    cohorts: number;
  };
}

export type AcademicLifecycleMode =
  | 'ACTIVE_TERM'
  | 'UPCOMING_TERM'
  | 'BETWEEN_TERMS'
  | 'CLOSURE_GRACE'
  | 'HISTORICAL'
  | 'TERM_ENDED'
  | 'ACADEMIC_YEAR_ENDED'
  | 'NO_ACADEMIC_SETUP';

export type AcademicLifecycleTransitionKind =
  | 'NONE'
  | 'WAIT_FOR_UPCOMING_TERM'
  | 'CREATE_TERM'
  | 'CREATE_ACADEMIC_YEAR'
  | 'COMPLETE_INITIAL_SETUP';

export interface AcademicLifecycleTransition {
  kind: AcademicLifecycleTransitionKind;
  curriculum_id?: number | null;
  academic_year_id?: number | null;
  term_id?: number | null;
  reason?: string;
  starts_on?: string | null;
}

export interface AcademicLifecycleContext {
    readiness?: {
      academic_year_id: number;
      state: 'READY' | 'PREPARING';
      operationally_ready: boolean;
      message: string;
      blockers: Array<{ code: string; message: string; action: string }>;
    } | null;
  mode: AcademicLifecycleMode;
  current_date?: string;
  today?: string;
  organization: number | null;
  curriculum?: {
    id: number;
    name: string;
    curriculum_type?: string;
  } | null;
  curriculum_id?: number | null;
  curriculum_name?: string | null;
  academic_year: AcademicYear | null;
  term?: Term | null;
  current_term?: Term | null;
  active_term?: Term | null;
  upcoming_term?: Term | null;
  previous_term?: Term | null;
  message: string;
  allows_current_work?: boolean;
  allows_new_teaching?: boolean;
  allows_cleanup?: boolean;
  transition?: AcademicLifecycleTransition;
  actions?: Array<{
    key: string;
    label: string;
    href?: string;
  }>;
}

// Academic Year
export interface AcademicYear {
  id: number;
  name: string;
  curriculum?: number | null;
  curriculum_name?: string | null;
  start_date: string;
  end_date: string;
  is_current: boolean;
  terms_count: number;
  cohorts_count: number;
  created_at: string;
  updated_at: string;
  deletion: AcademicSetupDeletionImpact;
  current_eligibility: 'ELIGIBLE' | 'FUTURE' | 'ENDED';
  current_ineligibility_reason: string | null;
  can_set_current: boolean;
  transition_eligibility: AcademicYearTransitionEligibility;
  transition_progress: {
    count: number;
    latest_transition_id: number | null;
    latest_status: AcademicYearTransitionStatus | null;
  };
}

export type AcademicYearTransitionMode =
  | 'FUTURE_PREPARATION'
  | 'CURRENT_TRANSITION'
  | 'ENDED'
  | 'UNAVAILABLE';

export type AcademicYearTransitionStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';

export interface AcademicYearTransitionEligibility {
  mode: AcademicYearTransitionMode;
  can_execute: boolean;
  reason: string | null;
  effective_date: string | null;
}

export type YearTransitionLearnerDecision = 'PROMOTE' | 'REPEAT' | 'EXCLUDE' | 'COMPLETE' | 'EXIT';

export interface YearTransitionCurriculumConfiguration {
  pathway_id?: number;
  track_id?: number;
  combination_id?: number;
}

export interface YearTransitionCurriculumConfigurationSummary {
  pathway_id: number;
  pathway_code: string;
  pathway_name: string;
  track_id: number | null;
  track_code: string | null;
  track_name: string | null;
  combination_id: number | null;
  combination_code: string | null;
  combination_name: string | null;
}

export interface YearTransitionConfigurationResolution {
  source_configuration: YearTransitionCurriculumConfigurationSummary | null;
  resolved_configuration: YearTransitionCurriculumConfiguration;
  resolved_summary: YearTransitionCurriculumConfigurationSummary;
  resolution_source: 'INHERITED' | 'OVERRIDE' | 'EXISTING_DESTINATION';
  compatibility_status: 'COMPATIBLE' | 'BLOCKED';
  blockers: AcademicYearTransitionConflict[];
}

export interface YearTransitionCohortRequest {
  source_cohort_id: number;
  destination_level?: string;
  destination_stream?: string;
  curriculum_configuration?: YearTransitionCurriculumConfiguration;
  confirm_subjects?: boolean;
  confirm_pending_subjects?: boolean;
  destination_cohort_id?: number;
  repeat_destination_cohort_id?: number;
  reconcile_existing_rollover?: boolean;
  carry_structure?: boolean;
  confirm_teacher_inheritance?: boolean;
  learner_default_decision?: YearTransitionLearnerDecision;
  learner_decisions: Array<{
    student_id: number;
    decision: YearTransitionLearnerDecision;
  }>;
}

export interface YearTransitionIntakeRequest {
  level: string;
  stream?: string;
  curriculum_configuration?: YearTransitionCurriculumConfiguration;
  subject_ids?: number[];
  destination_cohort_id?: number;
  reconcile_existing?: boolean;
}

export interface AcademicYearTransitionRequest {
  source_academic_year_id: number;
  group_defaults?: Array<{
    source_cohort_ids: number[];
    decision: YearTransitionLearnerDecision;
  }>;
  cohort_plans?: YearTransitionCohortRequest[];
  intake_cohorts?: YearTransitionIntakeRequest[];
  plan_digest?: string;
  operation_id?: string;
  expected_revision?: string;
}

export interface AcademicYearTransitionLearnerPlan {
  student_id: number;
  admission_number: string;
  name: string;
  source_enrollment_id: number;
  decision: YearTransitionLearnerDecision | null;
  eligible: boolean;
  reason: string | null;
}

export interface AcademicYearTransitionConflict {
  code: string;
  message: string;
  destination_cohort_id?: number;
  retryable?: boolean;
}

export interface AcademicYearTransitionPlanItem {
  item_key: string;
  kind: 'COHORT' | 'INTAKE' | 'TERMINAL';
  position: number;
  source_cohort: {
    id: number;
    name: string;
    level: string;
    stream: string;
  } | null;
  destination: {
    level: string;
    stream: string;
    curriculum_configuration: YearTransitionCurriculumConfiguration;
    subject_ids?: number[];
    destination_cohort_id?: number | null;
    repeat_destination_cohort_id?: number | null;
  } | null;
  progression?: {
    status: 'SUPPORTED' | 'TERMINAL' | 'UNRESOLVED';
    destination_level?: string;
    destination_level_label?: string;
    reason?: string;
  };
  curriculum_preview?: {
    compatible_subjects?: Array<{ subject_name?: string; subject__name?: string }>;
    pending_registration_subjects?: Array<{
      cohort_subject_id: number;
      subject_name?: string;
      destination_subject_name?: string;
      destination_subject_code?: string;
      destination_subject_profile_id: number;
      outcome: 'PENDING_REGISTRATION';
      policy_category?: 'CORE' | 'PATHWAY' | 'COMMON_PROVISION';
      policy_label?: string;
      reason: 'destination_organization_subject_registration_required';
      message?: string;
      reviewed_learner_ids?: number[];
      reviewed_teacher_ids?: number[];
      is_compulsory?: boolean;
    }>;
    incompatible_subjects?: Array<{
      cohort_subject_id?: number;
      subject_name?: string;
      destination_subject_name?: string;
      destination_subject_code?: string;
      destination_subject_profile_id?: number;
      outcome?: 'NEEDS_REVIEW';
      reason: string;
      message?: string;
      destination_identity?: {
        status:
          | 'NOT_FOUND'
          | 'AMBIGUOUS'
          | 'NOT_ALLOWED'
          | 'POLICY_INCOMPLETE'
          | 'UNAVAILABLE'
          | 'RESOLVED';
        reason?: string;
        match_strategy?: 'EXACT_CODE' | 'EXACT_TITLE' | 'DECLARED_ALIAS' | 'CANONICAL_ID';
        candidates?: Array<{
          id: number;
          subject_code: string;
          title: string;
          level: string;
          organization_id: number | null;
        }>;
      };
    }>;
    destination_pathway?: { id: number; code: string; name: string } | null;
    configuration_resolution?: YearTransitionConfigurationResolution | null;
  } | null;
  assignment_preview?: {
    candidate_assignments: Array<{
      source_cohort_subject_id: number;
      destination_cohort_subject_id?: number;
      subject_name: string;
      teacher_id: number;
      teacher_name: string;
      requires_explicit_review?: boolean;
      approved?: boolean;
      vacancy_state?: 'UNASSIGNED' | 'AMBIGUOUS_LEGACY_HISTORY';
    }>;
    destination_assignments?: Array<{
      destination_cohort_subject_id: number;
      subject_name: string;
      assignments: Array<{ teacher_id: number; teacher_name: string }>;
      history_source: string;
      history_sufficient: boolean;
    }>;
    skipped_targets: CohortRolloverSkippedTarget[];
    review_required?: boolean;
  } | null;
  structure_carry?: {
    decision: 'CARRY' | 'DO_NOT_CARRY';
    creates_destination_structure: boolean;
    carries_compatible_subjects: boolean;
    reconciles_eligible_teachers: boolean;
    learner_decisions_independent: true;
  };
  learners: AcademicYearTransitionLearnerPlan[];
  learner_summary: {
    total: number;
    resolved: number;
    unresolved: number;
    decisions: Record<YearTransitionLearnerDecision, number>;
  };
  learner_default: {
    decision: YearTransitionLearnerDecision | null;
    source: 'GROUP' | 'COHORT' | null;
    exception_count: number;
  };
  existing_rollover?: { destination_cohort_id: number; recognized: boolean } | null;
  blocking_conflicts: AcademicYearTransitionConflict[];
  confirm_subjects?: boolean;
  confirm_pending_subjects?: boolean;
  confirm_teacher_inheritance?: boolean;
  reconcile_existing_rollover?: boolean;
}

export interface AcademicYearTransitionPreview {
  source_academic_year: { id: number; name: string };
  destination_academic_year: {
    id: number;
    name: string;
    is_current: boolean;
    term_count: number;
  };
  items: AcademicYearTransitionPlanItem[];
  summary: {
    cohorts: {
      carried: number;
      not_carried: number;
      intake: number;
      existing_intake: number;
      created: number;
      reconciled: number;
      skipped: number;
    };
    learners: Record<YearTransitionLearnerDecision, number> & { total: number; unresolved: number };
    teachers: { proposed: number; preserved: number; skipped: number };
    blocking_conflicts: number;
  };
  mode: AcademicYearTransitionMode;
  effective_date: string;
  boundaries: {
    activates_destination_year: false;
    closes_source_year: false;
    changes_terms_or_calendar: false;
    copies_teaching_records: false;
    copied_records: string[];
    historical_records_not_copied: string[];
  };
  plan_digest: string;
  ready: boolean;
}

export interface AcademicYearTransitionLearnerReview {
  count: number;
  page: number;
  page_size: number;
  next_page: number | null;
  previous_page: number | null;
  plan_digest: string;
  results: Array<
    AcademicYearTransitionLearnerPlan & {
      source_cohort: NonNullable<AcademicYearTransitionPlanItem['source_cohort']>;
      default_decision: YearTransitionLearnerDecision | null;
      is_exception: boolean;
    }
  >;
}

export interface AcademicYearTransitionResultItem {
  id: number;
  item_key: string;
  kind: 'COHORT' | 'INTAKE' | 'TERMINAL';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
  source_cohort_id: number | null;
  destination_cohort_id: number | null;
  plan: AcademicYearTransitionPlanItem;
  result: Record<string, unknown>;
  error: AcademicYearTransitionConflict & { conflicts?: AcademicYearTransitionConflict[] };
}

export interface AcademicYearTransitionResult {
  id: number;
  status: AcademicYearTransitionStatus;
  plan_digest: string;
  request_payload: AcademicYearTransitionRequest;
  source_academic_year_id: number;
  destination_academic_year_id: number;
  created_at: string;
  updated_at: string;
  items: AcademicYearTransitionResultItem[];
  summary: Record<'COMPLETED' | 'BLOCKED' | 'PENDING' | 'IN_PROGRESS', number>;
  destination_eligibility: AcademicYearTransitionEligibility;
  permitted_actions: {
    view_results: boolean;
    resume: boolean;
    fresh_review_required: boolean;
  };
  subject_readiness: {
    status: 'READY' | 'PENDING_SETUP';
    pending_count: number;
    resolved_count: number;
    cancelled_count: number;
    items: Array<{
      id: number;
      state: PendingSubjectSetupState;
      destination_cohort_id: number;
      canonical_snapshot: Record<string, unknown>;
    }>;
  };
}

export type PendingSubjectSetupState = 'PENDING' | 'REVIEW_REQUIRED' | 'RESOLVED' | 'CANCELLED';

export interface PendingSubjectSetupItem {
  canonical_source: string;
  canonical_subject_id: number;
  canonical_key: string;
  destination_academic_year_id: number;
  id: number;
  state: PendingSubjectSetupState;
  transition_id: number;
  transition_item_id: number;
  source_cohort_subject_id: number;
  source_cohort_name: string;
  source_subject_name: string;
  destination_cohort_id: number;
  destination_cohort_name: string;
  canonical_snapshot: {
    subject_code?: string;
    subject_name?: string;
    level?: string;
    source_subject_name?: string;
  };
  is_compulsory: boolean;
  reviewed_learner_count: number;
  reviewed_teacher_count: number;
  availability:
    | 'PENDING_REGISTRATION'
    | 'AVAILABLE'
    | 'REVIEW_REQUIRED'
    | 'BLOCKED'
    | PendingSubjectSetupState;
  can_complete: boolean;
  reason?: string | null;
  message?: string | null;
  effective_date?: string | null;
  destination_subject_id?: number;
  destination_cohort_subject_id?: number | null;
  learner_outcomes?: {
    eligible: number[];
    already_enrolled: number[];
    no_longer_in_destination: number[];
    explicitly_removed: number[];
  };
  teacher_outcomes?: {
    eligible: number[];
    already_or_replacement_staffed: number[];
    no_longer_eligible: number[];
  };
  outcome: Record<string, unknown>;
}

export interface PendingSubjectSetupPreview {
  items: PendingSubjectSetupItem[];
  preview_digest: string;
  summary: {
    pending: number;
    available: number;
    review_required: number;
    resolved: number;
    cancelled: number;
  };
}

export interface AcademicYearTransitionResultList {
  results: AcademicYearTransitionResult[];
  transition_eligibility: AcademicYearTransitionEligibility;
}

export interface AcademicSetupDeletionItem {
  code: string;
  label: string;
  count: number;
}

export interface AcademicSetupDeletionImpact {
  eligible: boolean;
  code: string | null;
  reason: string | null;
  removes: AcademicSetupDeletionItem[];
  blockers: AcademicSetupDeletionItem[];
}

// Term
export interface Term {
  id: number;
  academic_year: number;
  academic_year_name: string;
  name: string;
  sequence: number;
  start_date: string;
  end_date: string;
  status: string;
  is_frozen: boolean;
  calendar_setup_completed_at: string | null;
  calendar_setup_completed_by: number | null;
  calendar_setup_completed_by_name: string;
  calendar_setup_reopened_at?: string | null;
  calendar_setup_reopened_by?: number | null;
  calendar_setup_reopened_by_name?: string;
  is_calendar_setup_complete: boolean;
  configuration_state: 'SETUP_OPEN' | 'SETUP_LOCKED' | 'HISTORICAL_LOCKED';
  configuration_actions: {
    can_edit_term: boolean;
    can_delete_term: boolean;
    can_add_calendar_event: boolean;
    can_edit_calendar_event: boolean;
    can_delete_calendar_event: boolean;
    can_complete_setup: boolean;
    can_reopen_setup: boolean;
  };
  configuration_locked_reason: string | null;
  week_count: number;
  actions?: {
    can_edit: boolean;
    can_delete: boolean;
    can_close?: boolean;
    can_complete_setup?: boolean;
    can_reopen_setup?: boolean;
    edit_blocked_reason?: string | null;
    delete_blocked_reason?: string | null;
    setup_locked_reason?: string | null;
  };
  created_at: string;
  deletion: AcademicSetupDeletionImpact;
}

export type TermCalendarEventType =
  | 'ENTRY_EXAM'
  | 'MIDTERM_EXAM'
  | 'MIDTERM_BREAK'
  | 'MAIN_EXAM'
  | 'EXIT_EXAM'
  | 'HOLIDAY'
  | 'PUBLIC_HOLIDAY'
  | 'SCHOOL_EVENT'
  | 'OTHER';

export type AcademicTodayModeValue =
  | 'TEACHING'
  | 'MIDTERM_BREAK'
  | 'MIDTERM_EXAM'
  | 'HOLIDAY'
  | 'TERM_ENDED_GRACE'
  | 'TERM_CLOSED';

export interface AcademicTodayModeEvent {
  id: number;
  title: string;
  event_type: TermCalendarEventType;
  start_date: string;
  end_date: string;
  affects_learning: boolean;
}

export interface AcademicActionEligibilityDecision {
  allowed: boolean;
  reason: string | null;
}

export interface AcademicTodayModeActionEligibility {
  create_new_work: AcademicActionEligibilityDecision;
  initiate_prepared_work: AcademicActionEligibilityDecision;
  reconcile_existing_work: AcademicActionEligibilityDecision;
  read_historical_work: AcademicActionEligibilityDecision;
}

export interface AcademicTodayMode {
  mode: AcademicTodayModeValue;
  event: AcademicTodayModeEvent | null;
  message: string;
  teaching_paused: boolean;
  allows_cleanup: boolean;
  allows_new_teaching: boolean;
  action_eligibility?: AcademicTodayModeActionEligibility;
  resumes_on: string | null;
  daily_message?: string | null;
  is_last_day?: boolean;
}

export interface TermCalendarEvent {
  id: number;
  organization: number;
  academic_year: number;
  academic_year_name: string;
  term: number;
  term_name: string;
  title: string;
  event_type: TermCalendarEventType;
  start_date: string;
  end_date: string;
  start_week_number: number | null;
  end_week_number: number | null;
  affects_learning: boolean;
  notes: string;
  created_by: number | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export const CURRICULUM_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Select curriculum type' },
  { value: '8-4-4', label: '8-4-4' },
  { value: 'CBE', label: 'CBE' },
  { value: 'CAMBRIDGE', label: 'Cambridge' },
];

export type CurriculumType = (typeof CURRICULUM_TYPE_OPTIONS)[number]['value'];

export type CurriculumOfferingStatus =
  | 'ACTIVE'
  | 'DISABLE_REQUESTED'
  | 'DRAINING'
  | 'FINALIZING'
  | 'DISABLED'
  | 'REACTIVATING'
  | 'FAILED';

export type CurriculumDisableRequestStatus =
  | 'PENDING'
  | 'DRAINING'
  | 'WAITING_DUE_DATES'
  | 'FINALIZING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED';

export type CurriculumDisableMode = 'GRACEFUL' | 'FORCE';

export interface Curriculum {
  id: number;
  name: string;
  curriculum_type: CurriculumType;
  curriculum_type_display: string;
  source: 'platform' | 'plugin' | 'custom';
  description: string;
  is_active: boolean;
  offering_status: CurriculumOfferingStatus;
  offering_status_display: string;
  subjects_count: number;
  cohorts_count: number;
  created_at: string;
}

export interface CurriculumDisableAcademicSetupImpact {
  cohort_count?: number;
  cohort_ids?: number[];
  subject_count?: number;
  subject_ids?: number[];
  cohort_subject_count?: number;
  cohort_subject_ids?: number[];
  active_cohort_instructor_count?: number;
  active_cohort_subject_instructor_count?: number;
}

export interface CurriculumDisableSessionImpact {
  in_progress_count?: number;
  in_progress_ids?: number[];
  scheduled_future_count?: number;
  scheduled_future_ids?: number[];
  scheduled_total_count?: number;
  scheduled_total_ids?: number[];
  requiring_completion_count?: number;
  requiring_completion_ids?: number[];
  incomplete_attendance_count?: number;
  incomplete_attendance_ids?: number[];
  taught_outcomes_pending_count?: number;
  taught_outcomes_pending_ids?: number[];
  completed_count?: number;
  completed_ids?: number[];
}

export interface CurriculumDisableLessonPlanImpact {
  draft_count?: number;
  draft_ids?: number[];
  reviewed_ready_count?: number;
  reviewed_ready_ids?: number[];
  scheduled_unused_count?: number;
  scheduled_unused_ids?: number[];
  used_count?: number;
  used_ids?: number[];
}

export interface CurriculumDisableAssessmentImpact {
  draft_count?: number;
  draft_ids?: number[];
  active_open_count?: number;
  active_open_ids?: number[];
  future_due_count?: number;
  future_due_ids?: number[];
  past_due_not_finalized_count?: number;
  past_due_not_finalized_ids?: number[];
  partial_scores_count?: number;
  partial_score_assessment_ids?: number[];
  finalized_count?: number;
  finalized_ids?: number[];
}

export interface CurriculumDisableReportingImpact {
  active_policy_count?: number;
  active_policy_ids?: number[];
  grade_summaries_stale_count?: number;
  attendance_summaries_stale_count?: number;
  computed_grade_count?: number;
}

export interface CurriculumDisableAffectedUser {
  user_id: number;
  email: string;
  full_name: string;
}

export interface CurriculumDisableAffectedInstructor extends CurriculumDisableAffectedUser {
  cohort_ids?: number[];
  cohort_names?: string[];
  cohort_subject_ids?: number[];
  subject_ids?: number[];
  subject_codes?: string[];
  subject_names?: string[];
  session_count?: number;
  assessment_count?: number;
}

export interface CurriculumDisableUserImpact {
  affected_admins?: CurriculumDisableAffectedUser[];
  affected_instructors?: CurriculumDisableAffectedInstructor[];
}

export interface CurriculumDisableBlockingImpact {
  session_ids?: number[];
  assessment_ids?: number[];
  safe_to_finalize_gracefully?: boolean;
}

export interface CurriculumDisableImpactSnapshot {
  curriculum_id: number;
  curriculum_name: string;
  curriculum_type: string;
  offering_status: CurriculumOfferingStatus;
  is_active: boolean;
  snapshot_taken_at: string;
  recommended_finalize_after?: string | null;
  academic_setup?: CurriculumDisableAcademicSetupImpact;
  sessions?: CurriculumDisableSessionImpact;
  lesson_plans?: CurriculumDisableLessonPlanImpact;
  assessments?: CurriculumDisableAssessmentImpact;
  reporting?: CurriculumDisableReportingImpact;
  users?: CurriculumDisableUserImpact;
  blocking?: CurriculumDisableBlockingImpact;
}

export interface CurriculumDisableFinalizationClosureSummary {
  curriculum_id?: number;
  curriculum_name?: string;
  mode?: CurriculumDisableMode;
  finalized_at?: string;
  historical_read_only?: boolean;
}

export interface CurriculumDisableFinalizationCohortSnapshot {
  id: number;
  name: string;
  subject_count: number;
  learner_count: number;
}

export interface CurriculumDisableFinalizationSubjectSnapshot {
  id: number;
  code: string;
  name: string;
  cohort_count: number;
}

export interface CurriculumDisableFinalizationSessionsSnapshot {
  completed_in_progress_count?: number;
  completed_in_progress_ids?: number[];
  cancelled_scheduled_count?: number;
  cancelled_scheduled_ids?: number[];
}

export interface CurriculumDisableFinalizationLessonPlansSnapshot {
  archived_lesson_plan_count?: number;
  archived_lesson_plan_ids?: number[];
}

export interface CurriculumDisableFinalizationAssessmentsSnapshot {
  finalized_open_assessment_count?: number;
  finalized_open_assessment_ids?: number[];
  partial_score_assessment_ids?: number[];
  partial_score_assessment_count?: number;
}

export interface CurriculumDisableFinalizationReportingSnapshot {
  attendance_summary_count?: number;
  grade_summary_count?: number;
  cohort_summary_count?: number;
  subject_summary_count?: number;
  assessment_type_summary_count?: number;
  computed_grade_count?: number;
  stale_grade_summary_count?: number;
  stale_attendance_summary_count?: number;
  policy_count?: number;
}

export interface CurriculumDisableFinalizationLearnerSnapshot {
  active_cohort_enrollment_count?: number;
  active_subject_enrollment_count?: number;
}

export interface CurriculumDisableFinalizationNotificationSnapshot {
  admin_errors?: Array<{ email: string; error: string }>;
  admins_sent?: string[];
  delivery_status?: 'SENT' | 'PARTIAL_FAILED' | 'FAILED' | 'SKIPPED';
  instructor_errors?: Array<{ email: string; error: string }>;
  instructors_sent?: string[];
}

export interface CurriculumDisableFinalizationSnapshot {
  impact_snapshot?: CurriculumDisableImpactSnapshot;
  closure_summary?: CurriculumDisableFinalizationClosureSummary;
  cohorts?: CurriculumDisableFinalizationCohortSnapshot[];
  subjects?: CurriculumDisableFinalizationSubjectSnapshot[];
  sessions?: CurriculumDisableFinalizationSessionsSnapshot;
  lesson_plans?: CurriculumDisableFinalizationLessonPlansSnapshot;
  assessments?: CurriculumDisableFinalizationAssessmentsSnapshot;
  reporting?: CurriculumDisableFinalizationReportingSnapshot;
  learners?: CurriculumDisableFinalizationLearnerSnapshot;
  instructors?: CurriculumDisableAffectedInstructor[];
  notifications?: CurriculumDisableFinalizationNotificationSnapshot;
}

export interface CurriculumDisableRequest {
  id: number;
  organization: number;
  curriculum: number;
  curriculum_name: string;
  curriculum_type: string;
  curriculum_offering_status: CurriculumOfferingStatus;
  installed_plugin_id: number | null;
  requested_by: number | null;
  requested_by_email: string | null;
  mode: CurriculumDisableMode;
  status: CurriculumDisableRequestStatus;
  requested_at: string;
  confirmed_at: string | null;
  drain_started_at: string | null;
  finalize_after: string | null;
  finalized_at: string | null;
  cancelled_at: string | null;
  failed_at: string | null;
  failure_reason: string;
  impact_snapshot: CurriculumDisableImpactSnapshot;
  finalization_snapshot: CurriculumDisableFinalizationSnapshot;
  admin_notification_sent_at: string | null;
  instructor_notifications_sent_at: string | null;
  idempotency_key: string;
  created_at: string;
  updated_at: string;
}

export interface CurriculumDisableImpactResponse {
  curriculum_id: number;
  offering_status: CurriculumOfferingStatus;
  active_disable_request_id: number | null;
  impact_snapshot: CurriculumDisableImpactSnapshot;
}

export interface RequestCurriculumDisablePayload {
  mode: CurriculumDisableMode;
  confirm?: boolean;
  finalize_after?: string | null;
}

export interface RequestCurriculumDisableResponse {
  created: boolean;
  request: CurriculumDisableRequest;
  impact_snapshot: CurriculumDisableImpactSnapshot;
}

export interface CurriculumDisableRequestTransitionPayload {
  finalize_after?: string | null;
}

// Subject
export interface Subject {
  id: number;
  curriculum: number;
  curriculum_name: string;
  curriculum_type: CurriculumType;
  code: string;
  name: string;
  level: string;
  description: string;
  created_at: string;
}

export interface SubjectDetail extends Subject {
  teachers: Array<Record<string, unknown>>;
  cohorts_offering: {
    cohort_id: number;
    cohort_name: string;
    is_compulsory: boolean;
    cohort_subject_id?: number | null;
    academic_year_name?: string | null;
    learner_count?: number | null;
    available_count?: number | null;
  }[];
}

export interface SubjectCatalogItem {
  id: string;
  source: string;
  curriculum: number;
  curriculum_id?: number;
  catalog_subject_id: string;
  catalogue_profile_id?: number;
  code: string;
  subject_code?: string;
  name: string;
  title?: string;
  level: string;
  description: string;
  offered: boolean;
  offering_id: string | null;
  org_subject_id?: number | null;
  cohort_assignment_count: number;
  status?: SubjectOfferingCatalogStatus;
  plugin_key?: string | null;
  metadata?: SubjectCatalogMetadata;
}

export interface SubjectOfferingMutationPayload {
  curriculum: number;
  catalog_subject_id: string;
  level?: string;
}

export interface CurriculumImportRequestSummary {
  id: number;
  status: 'REQUESTED' | 'COMPLETED' | 'CANCELLED' | 'FAILED';
  requested_at: string;
  requested_by: number | null;
  support_notification_queued_at?: string | null;
  support_notification_sent_at?: string | null;
}

export interface CurriculumImportRequestPayload {
  curriculum: number;
  catalog_subject_id: string;
  subject_code?: string;
  subject_name: string;
  level: string;
  platform_subject_id?: number | null;
  content_status?: string;
}

export interface CurriculumImportRequestResponse {
  detail: string;
  created: boolean;
  request: CurriculumImportRequestSummary;
}

export type SubjectOfferingCatalogStatus =
  | 'AVAILABLE'
  | 'OFFERED'
  | 'REACTIVATED'
  | 'DROP_SCHEDULED'
  | 'DROP_PENDING_TERM_CLOSE'
  | 'DROPPED_HISTORICAL';

export interface SubjectCatalogMetadata {
  subject_profile_id?: number;
  catalogue_profile_id?: number;
  offering_status?: SubjectOfferingCatalogStatus;
  drop_scheduled?: boolean;
  drop_request_id?: number | null;
  can_offer?: boolean;
  can_remove?: boolean;
  can_restore?: boolean;
  can_reoffer?: boolean;
  status_label?: string;
  content_status?: string;
  is_content_ready?: boolean;
  platform_subject_id?: number | null;
  curriculum_import_requested?: boolean;
  curriculum_import_request?: CurriculumImportRequestSummary | null;
  [key: string]: unknown;
}

// Cohort
export interface Cohort {
  id: number;
  name: string;
  curriculum: number;
  curriculum_name: string;
  curriculum_type: CurriculumType;
  academic_year: number;
  academic_year_name: string;
  level: string;
  stream?: string;
  students_count: number;
  subjects_count: number;
  is_current_year: boolean;
  cbc_profile?: CbcCohortProfileSummary | null;
  is_operational?: boolean;
  setup_status?: 'READY' | 'INCOMPLETE';
  setup_incomplete_reason?: string | null;
  valid_class_subject_count?: number;
  invalid_class_subject_count?: number;
  curriculum_setup?: {
    status: 'DRAFT' | 'CONFIGURED' | 'ACTIVE' | 'NOT_APPLICABLE';
    configured: boolean;
    locked: boolean;
    active_learner_count: number;
    blocking_reasons: Array<{ code: string; message: string; [key: string]: unknown }>;
  };
  configuration_status?: 'DRAFT' | 'CONFIGURED' | 'ACTIVE' | 'NOT_APPLICABLE';
  active_learner_count?: number;
  created_at: string;
}

export interface CohortSubject {
  academic_year_id?: number;
  academic_year_name?: string;
  display_label?: string;
  id: number;
  cohort: number;
  cohort_id?: number;
  cohort_name: string;
  cohort_level: string;
  subject: number;
  subject_id?: number;
  subject_name: string;
  subject_code: string;
  curriculum_name: string;
  curriculum_type: CurriculumType;
  is_compulsory: boolean;
  subject_source?: string | null;
  teaching_link_id?: number | null;
  cbc_cohort_subject_id?: number | null;
  subject_profile_id?: number | null;
  subject_category?: CbcSubjectCategory;
  locked?: boolean;
  blocked_reason?: string | null;
  message?: string;
  sync_summary?: {
    core_subjects_linked: number;
    learners_synced: number;
    enrollments_created_or_active: number;
  };

  has_active_instructor?: boolean;
  active_instructor?: {
    user_id: number;
    full_name: string;
    email: string;
    assigned_at: string;
  } | null;
  current_instructor_id?: number | null;
  current_instructor_name?: string | null;
}

export interface LearnerSubjectOption {
  id: string;
  source: 'kernel' | 'cbc' | 'cambridge';
  subject_id: number | null;
  subject_name: string;
  subject_code: string;
  cohort_subject_id: number | null;
  cohort_id: number | null;
  cohort_name: string;
  curriculum_type: string;
  active: boolean;
  enrolled: boolean;
}

export interface LearnerSubjectOptionsResponse {
  learner: number;
  results: LearnerSubjectOption[];
}

export interface CohortSubjectLearnerCounts {
  enrolled: number;
  available: number;
  cohort_total: number;
}

export interface CohortSubjectLearnerListResponse {
  cohort_subject_id: number;
  cohort_id: number;
  subject_id: number;
  topic_subject_id?: number | null;
  subject_name: string;
  counts: CohortSubjectLearnerCounts;
  enrolled: StudentSummary[];
  available: StudentSummary[];
}

export interface BulkSubjectEnrollResponse {
  cohort_subject_id: number;
  created: number;
  reactivated: number;
  already_active: number;
  rejected: number;
  processed: number;
  revisions: Record<string, number>;
}

export interface BulkSubjectUnenrollResponse {
  cohort_subject_id: number;
  deactivated: number;
  already_inactive: number;
  missing: number;
  processed: number;
  revisions: Record<string, number>;
}

export interface CohortDetail extends Cohort {
  subjects: CohortSubject[];
}

// Form Data Types
export interface AcademicYearFormData {
  name: string;
  curriculum: number | '';
  start_date: string;
  end_date: string;
  is_current: boolean;
}

export interface TermFormData {
  academic_year: number;
  name: string;
  sequence: number;
  start_date: string;
  end_date: string;
}

export interface CurriculumFormData {
  name: string;
  curriculum_type: CurriculumType;
  description: string;
  is_active: boolean;
}

export interface SubjectFormData {
  curriculum: number;
  code: string;
  name: string;
  level: string;
  description: string;
}

export interface CohortFormData {
  name: string;
  curriculum: number;
  academic_year: number;
  level: string;
  stream?: string;
  subjects?: Array<{
    subject_id: number;
    is_compulsory: boolean;
  }>;
}

export interface CohortSubjectFormData {
  subject_id: number;
  is_compulsory: boolean;
}

export interface CohortRolloverAssignmentResult {
  source_cohort_subject_id: number;
  destination_cohort_subject_id: number;
  teacher_id: number;
  teacher_name: string;
  subject_name: string;
  assignment_source: string;
}

export interface CohortRolloverSkippedTarget {
  source_cohort_subject_id: number;
  destination_cohort_subject_id?: number;
  teacher_id?: number;
  teacher_name?: string;
  subject_name?: string;
  reason: string;
  message: string;
}

export interface CohortRolloverRequest {
  new_level: string;
  new_stream?: string;
  copy_subjects?: boolean;
  pathway_id?: number;
  track_id?: number;
  combination_id?: number;
  confirm_subjects?: boolean;
}

export interface CohortRolloverPreview {
  replayed?: boolean;
  destination_cohort_id?: number;
  destination_pathway?: { id: number; code: string; name: string };
  curriculum_configuration?: YearTransitionCurriculumConfiguration;
  configuration_resolution?: YearTransitionConfigurationResolution | null;
  compatible_cohort_subject_ids: number[];
  compatible_subjects: Array<{
    cohort_subject_id?: number;
    id?: number;
    subject_name?: string;
    subject__name?: string;
  }>;
  incompatible_subjects: Array<{
    cohort_subject_id: number;
    subject_name: string;
    reason: string;
    message: string;
  }>;
  assignment_inheritance: 'eligible_active_teachers';
  assignment_preview: {
    candidate_assignments: Array<{
      source_cohort_subject_id: number;
      subject_name: string;
      teacher_id: number;
      teacher_name: string;
    }>;
    skipped_targets: CohortRolloverSkippedTarget[];
  };
}

export interface CohortRolloverResponse {
  cohort: Cohort;
  rollover: {
    replayed: boolean;
    destination_cohort_id: number;
    inherited_assignments: CohortRolloverAssignmentResult[];
    skipped_targets: CohortRolloverSkippedTarget[];
    curriculum_configuration?: YearTransitionCurriculumConfiguration;
    configuration_resolution?: YearTransitionConfigurationResolution | null;
  };
}

export interface TermQueryParams {
  academic_year?: number;
  organization?: number;
  curriculum?: number;
  cohort?: number;
  cohort_subject?: number;
}

export interface AcademicTermContextSummary {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
}

export interface InstructorCohortAccessAssignment {
  cohort_id: number;
  cohort_name: string;
  curriculum_id?: number | null;
  curriculum_name: string;
  curriculum_type: string;
  academic_year?: string | null;
  academic_year_id?: number | null;
  academic_year_name?: string | null;
  level?: string | null;
  stream?: string | null;
  students_count?: number | null;
  subjects_count?: number | null;
  is_current_year: boolean;
  current_term?: AcademicTermContextSummary | null;
  is_operational?: boolean;
  setup_status?: 'READY' | 'INCOMPLETE';
  setup_incomplete_reason?: string | null;
  valid_class_subject_count?: number | null;
  invalid_class_subject_count?: number | null;
  assignment_source?: string | null;
}

export interface TeachingAssignment {
  year_readiness?: { operationally_ready: boolean; message: string; blockers: Array<{ code: string; message: string; action: string }> } | null;
  source?: string | null;
  subject_source?: string | null;
  teaching_link_id?: number | null;
  cohort_subject_id?: number | null;
  cbc_cohort_subject_id?: number | null;
  cambridge_cohort_subject_id?: number | null;
  cohort_id: number;
  cohort_name: string;
  subject_id: number;
  /** Kernel/workspace Subject identity. CBC subject_id is the CBC teaching link identity. */
  topic_subject_id?: number | null;
  assigned?: boolean;
  subject_name: string;
  subject_code?: string | null;
  subject_offering_status?: SubjectOfferingCatalogStatus | null;
  curriculum_id?: number | null;
  curriculum_name?: string | null;
  level: string;
  stream?: string | null;
  academic_year: string;
  academic_year_id?: number | null;
  academic_year_name?: string | null;
  is_current_year: boolean;
  current_term?: AcademicTermContextSummary | null;
  curriculum_type: string;
  covered: number;
  total: number;
  start_date: string;
  percentage: number;
  scheme_first_required?: boolean;
  offering_id?: number | null;
}

export interface TeachingCohortSubjectSummary {
  teaching_key: string;
  subject_id: number;
  subject_name: string;
  subject_code?: string | null;
}

export interface TeachingCohortSummary {
  cohort_id: number;
  cohort_name: string;
  level?: string | null;
  curriculum_type?: string | null;
  subject_count: number;
  subjects: TeachingCohortSubjectSummary[];
}

export interface SyllabusProgress {
  cohort_id: number;
  cohort_name: string;
  academic_year: string;
  subjects: SubjectProgress[];
  overall: { covered: number; total: number; percentage: number };
}

export interface SubjectProgress {
  cohort_subject_id: number;
  subject_id: number;
  subject_name: string;
  subject_code: string;
  level: string;
  covered: number;
  total: number;
  percentage: number;
}

export interface HistoryEntry {
  log_id: number;
  cohort_subject_id: number;
  cohort_name: string;
  subject_name: string;
  subject_code: string;
  academic_year: string;
  organization_id: number;
  organization_name: string;
  assigned_at: string;
  unassigned_at: string | null;
  is_active: boolean;
  duration_days: number;
  end_reason: string | null;
  assigned_by: string | null;
  unassigned_by: string | null;
}
