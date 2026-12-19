import type { PaginatedResponse } from '@/app/core/types/api';
import type { OperationalScope } from '@/app/core/lib/academicScope';

export type SchemeStatus = 'DRAFT' | 'GENERATED';
export interface SchemePreparationContext {
    scheme: number;
    scheme_entry: number;
    scheme_application: number;
    scheme_revision: number;
    cohort_subject: number;
    term: number;
    planned_outcomes: import('./lessonPlans').PlannedOutcome[];
    curriculum_metadata: Record<string, unknown>;
    lesson_plan: import('./lessonPlans').LessonPlan | null;
}
export type SchemeGenerationMode = 'AI_ASSISTED_DRAFT' | 'MANUAL_DRAFT';
export type SchemeWeekType =
    | 'TEACHING'
    | 'MIDTERM_BREAK'
    | 'MIDTERM_EXAM'
    | 'ENTRY_EXAM'
    | 'EXIT_EXAM'
    | 'HOLIDAY'
    | 'OTHER';

export interface ExceptionalWeekInput {
    week_number: number;
    week_type: SchemeWeekType;
    affects_learning: boolean;
    notes?: string;
    label?: string;
}

export interface SchemeNonBlockingExamNotes {
    entry_exam_available?: boolean;
    entry_exam_affects_learning?: boolean;
    exit_exam_available?: boolean;
    exit_exam_affects_learning?: boolean;
}

export interface CurriculumRangeInput {
    capacity_policy?: SchemeCapacityPolicy;
    accepted_plan?: string;
    start_strand_id?: number;
    start_substrand_id?: number;
    end_strand_id?: number;
    end_substrand_id?: number;
    sequence?: SchemeContentSequenceEntry[];
}

export interface SchemeContentSequenceEntry {
    origin?: "RANGE" | "ADDITION" | "CARRY_FORWARD";
    source_scheme_id?: number;
    source_revision?: number;
    source_entry_id?: number;
    source_scheme_title?: string;
    entry_id: string;
    estimated_lessons?: number;
    stream_ids?: number[];
    follow_up_ids?: number[];
    sub_strand_id: number;
    coverage_state: 'TEACHER_CONFIRMED_UNFINISHED' | 'PLANNED_DELIVERY_UNCONFIRMED' | 'COVERAGE_UNKNOWN' | 'MASTERY_FOLLOW_UP' | 'RESOLVED';
    deferred: boolean;
}

export interface GenerateSchemePayload {
    term: number;
    cohort_subject: number;
    cohort_subject_ids?: number[];
    teacher?: number;
    title?: string;
    lessons_per_week: number;
    lesson_duration_minutes?: number;
    curriculum_range: CurriculumRangeInput;
    generation_mode?: SchemeGenerationMode;
}

export type SchemeApplicationStatus = 'ACTIVE' | 'DETACHED' | 'SUSPENDED' | 'HISTORICAL';

export interface SchemeApplication {
    cohort?: number;
    id: number;
    cohort_subject: number;
    cohort_name: string;
    subject_name: string;
    teacher: number | null;
    term: number;
    status: SchemeApplicationStatus;
    status_display?: string;
    is_origin: boolean;
    applied_at: string;
    detached_at: string | null;
    teaching_assignment_source?: string;
    teaching_assignment_source_id?: number | null;
    cohort_name_snapshot: string;
    subject_name_snapshot: string;
    teacher_name_snapshot: string;
}

export interface CompatibleCohortSubject {
    reason_code?: string;
    action_key?: string | null;
    eligible?: boolean;
    reason?: string | null;
    existing_scheme_id?: number | null;
    existing_application_id?: number | null;
    academic_year_name?: string;
    operational_grade?: string;
    id: number;
    cohort_id: number;
    cohort_name: string;
    subject_id: number;
    subject_name: string;
}

export interface SchemeGenerationJob {
    job_id: string;
    job_type: 'LESSON_PLAN' | 'SCHEME_OF_WORK';
    status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    stage: string;
    label: string;
    progress_percent: number;
    target_model: string;
    target_object_id: number | null;
    request_payload: Record<string, unknown>;
    result_payload: {
        scheme?: SchemeOfWork;
        teaching_detail_status?: 'complete' | 'partial' | 'failed' | 'not_requested';
        changed_entry_ids?: number[];
        skipped?: Array<{ entry_id: number; reason: string }>;
        detail?: string;
    };
    error_payload: Record<string, unknown>;
    duplicate?: boolean;
}

export interface SchemeEntry {
    source_slot?: number | null;
    missing_teaching_fields?: string[];
    can_enrich_teaching_details?: boolean;
    teaching_details_blocked_reason?: string | null;
    teaching_fields_blocked_reason?: string | null;
    applicable_for_preparation?: boolean;
    preparation?: { state: 'available' | 'existing' | 'ambiguous' | 'linked_session'; lesson_plan: { id: number; title: string; status: string } | null; previous_preparations?: Array<{ application: number; id: number; title: string; status: string }> };
    stream_coverage?: Array<{ cohort_subject_id: number; TAUGHT: number; PARTIALLY_TAUGHT: number; NOT_TAUGHT: number; NOT_CONFIRMED: number; delivery_state?: SchemeDeliveryState }>;
    mutation?: { replayed: boolean; response_is_current: boolean };
    scheme_revision?: number;
    id: number;
    scheme: number;
    week: number;
    week_number: number;
    week_type: SchemeWeekType;
    week_type_display: string;
    week_label: string;
    lesson: number;
    strand: string;
    sub_strand: string;
    lesson_learning_outcomes: string;
    learning_experiences: string;
    key_inquiry_questions: string;
    learning_resources: string;
    assessment_methods: string;
    reflection: string;
    can_regenerate?: boolean;
    curriculum_metadata: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}

export interface SchemeWeek {
    mutation?: { replayed: boolean; response_is_current: boolean };
    scheme_revision?: number;
    id: number;
    scheme: number;
    week_number: number;
    week_type: SchemeWeekType;
    week_type_display: string;
    label: string;
    notes: string;
    affects_learning: boolean;
    is_exceptional: boolean;
    is_active_learning_week: boolean;
    entries_count: number;
}

export interface SchemeOfWork {
    usage_state?: 'ACTIVE' | 'UNUSED' | 'ACTIVE_NOT_VISIBLE';
    archived_at?: string | null;
    deleted_at?: string | null;
    lifecycle?: Partial<Record<'remove_application' | 'delete' | 'archive' | 'unarchive', { allowed: boolean; blocked_reason: string | null }>> | null;
    calendar_weeks?: { id: number; start_date: string; end_date: string; is_current: boolean; can_prepare: boolean; explanation: string }[];
    can_edit?: boolean;
    can_assign?: boolean;
    can_prepare?: boolean;
    can_approve?: boolean;
    can_reopen?: boolean;
    mutation?: { replayed: boolean; response_is_current: boolean };
    revision: number;
    approved_revision: number | null;
    id: number;
    cohort_subject: number | null;
    teacher: number | null;
    teacher_name: string;
    cohort: number | null;
    cohort_name: string;
    subject: number | null;
    subject_name: string;
    curriculum: number | null;
    curriculum_name: string;
    term: number | null;
    term_name: string;
    academic_year: number | null;
    academic_year_name: string;
    level_label: string;
    title: string;
    status: SchemeStatus;
    status_display: string;
    generation_mode: SchemeGenerationMode;
    lessons_per_week: number;
    lesson_duration_minutes: number;
    non_blocking_exam_notes: SchemeNonBlockingExamNotes;
    curriculum_range: Partial<CurriculumRangeInput>;
    generation_context: Record<string, unknown>;
    generated_by_ai: boolean;
    ai_provider: string;
    ai_model: string;
    generated_at: string | null;
    is_historical: boolean;
    read_only_reason: string;
    term_week_count: number;
    active_learning_week_count: number;
    exceptional_week_count: number;
    total_lesson_slots?: number;
    entries_count: number;
    created_at: string;
    updated_at: string;
    entries?: SchemeEntry[];
    applications: SchemeApplication[];
    application_count: number;
}

export type SchemeComplianceStatus =
    | 'COMPLETE'
    | 'PARTIAL'
    | 'MISSING'
    | 'NEEDS_REVIEW'
    | 'NOT_EXPECTED';

export interface SchemeComplianceSummary {
    total_instructors: number;
    complete: number;
    partial: number;
    missing: number;
    needs_review: number;
}

export interface SchemeComplianceRow {
    instructor_id: number;
    instructor_name: string;
    instructor_email: string;
    subjects: Array<{ id: number | null; name: string }>;
    cohorts: Array<{ id: number | null; name: string }>;
    expected: number;
    submitted: number;
    generated: number;
    draft: number;
    missing: number;
    needs_review: number;
    compliance_percentage: number;
    status: SchemeComplianceStatus;
    status_label: string;
}

export interface SchemeComplianceResponse {
    term: {
        id: number;
        name: string;
    };
    summary: SchemeComplianceSummary;
    results: SchemeComplianceRow[];
    pagination: {
        count: number;
        next: number | null;
        previous: number | null;
    };
}

export interface SchemeComplianceQueryParams {
    term_id: number | string;
    subject_id?: number | string;
    cohort_id?: number | string;
    search?: string;
    compliance?: SchemeComplianceStatus | '';
    page?: number;
    page_size?: number;
    ordering?: string;
}

export interface InstructorSchemeDrilldownItem {
    id: number;
    title: string;
    cohort_subject_id: number | null;
    status: SchemeStatus;
    status_label: string;
    calendar_needs_review: boolean;
    calendar_review_reason: string;
    term: {
        id: number;
        name: string;
        start_date: string;
        end_date: string;
    } | null;
    cohort: { id: number | null; name: string } | null;
    subject: { id: number | null; name: string } | null;
    updated_at: string | null;
    generated_at: string | null;
}

export interface InstructorSchemeDrilldown {
    instructor: {
        id: number;
        name: string;
        email: string;
    };
    total: number;
    results: InstructorSchemeDrilldownItem[];
}

export interface SchemeListQueryParams {
    usage?: 'active' | 'unused' | 'archived' | 'all';
    scope?: OperationalScope;
    term?: number | string;
    teacher?: number | string;
    cohort_subject?: number | string;
    subject?: number | string;
    curriculum?: number | string;
    status?: SchemeStatus;
    search?: string;
    ordering?: string;
    page?: number;
    page_size?: number;
}

export interface SchemeUpdatePayload {
    title: string;
}

export interface SchemeWeekUpdatePayload {
    week_type?: SchemeWeekType;
    label?: string;
    notes?: string;
    affects_learning?: boolean;
}

export interface SchemeEntryUpdatePayload {
    learning_experiences?: string;
    key_inquiry_questions?: string;
    learning_resources?: string;
    assessment_methods?: string;
    reflection?: string;
}

export interface SchemeExportResponse {
    blob: Blob;
    fileName: string;
}

export interface SchemeSubjectSubStrandOption {
    id: number;
    name: string;
    code?: string;
    sequence?: number;
}

export interface SchemeSubjectStrandOption {
    source_subject?: string;
    is_operational_source?: boolean;
    subject_profile_id?: number;
    source_grade?: string;
    id: number;
    name: string;
    code?: string;
    sequence?: number;
    sub_strands: SchemeSubjectSubStrandOption[];
}

export type SchemeListResponse =
    | SchemeOfWork[]
    | PaginatedResponse<SchemeOfWork>;

export interface SchemeSuggestion {
    source_scheme_id?: number;
    source_revision?: number;
    source_entry_id?: number;
    source_scheme_title?: string;
    source_contexts?: string[];
    sub_strand_id: number;
    source_grade: string;
    source_profile_id: number;
    title: string;
    coverage_state: SchemeContentSequenceEntry['coverage_state'];
    cohort_subject_id: number;
    cohort_name: string;
    affected_learner_count: number;
    follow_up_ids: number[];
    explanation: string;
}
export interface SchemeCommand { operation_id: string; expected_revision: number; }

export type TeachingDetailsCommand = SchemeCommand & {
    week_id?: number;
    entry_id?: number;
    application_id?: number;
};

export interface SchemePacingPlan {
  weekly_capacity?: SchemeCapacity;
  identity: string;
  acceptance: string;
  sequence: SchemeContentSequenceEntry[];
  capacity: number;
  planned_use: number;
  progression: Array<{
    week_number: number;
    lesson: number;
    entry_id: string;
    topic: string;
    focus: string;
  }>;
  carry_forward: Array<{ entry_id: string; topic: string; lessons: number }>;
  flexible_slots: Array<{ week_number: number; lesson: number }>;
  assumptions: string[];
}

export interface SchemeCapacityPolicy {
  teaching_weekdays?: number[];
  weekly_overrides?: Record<string, number>;
}
export interface SchemeCapacity {
  identity?: string;
  capacity: number;
  policy: SchemeCapacityPolicy;
  weeks: Array<{ week_number: number; baseline: number; available: number; lost: number;
    method: 'TIMETABLE' | 'ESTIMATED'; ambiguities: string[]; teacher_corrected?: boolean;
    events: Array<{ id: number; title: string; affects_learning: boolean }> }>;
}
export type SchemeDeliveryState = 'delivered' | 'partial' | 'no_record' | 'upcoming' | 'uncertain';
export interface SchemeReviewSummary {
  scheme: number; application: number; subject: string; class_name: string; level: string;
  term: number; term_name: string; review_ready: boolean;
  metrics: Record<SchemeDeliveryState | 'planned' | 'additional' | 'flexible', number>;
}
export interface SchemeTermReview extends SchemeReviewSummary {
  count: number; page: number;
  next_term: { id: number; name: string; cohort_subject: number } | null;
  records: { id: number; focus: string; week: number; week_id: number; state: SchemeDeliveryState; additional: boolean;
    reflection: string; preparation: { state: string; lesson_plan: { id: number; title: string; status: string } } | null;
    sessions: { id: number; title: string; date: string; lesson_plan: number | null }[] }[];
}
