import type { Session, SessionPracticalContext } from '@/app/core/types/session';
import type { OperationalScope } from '@/app/core/lib/academicScope';
import type {
    PrepareAssignmentFromLessonPlanResponse,
    PreparedAssignmentsForLessonPlanResponse,
} from '@/app/core/types/assignments';

export type LessonPlanStatus =
    | 'DRAFT'
    | 'GENERATED'
    | 'REVIEWED'
    | 'SCHEDULED'
    | 'USED'
    | 'ARCHIVED';

export interface LessonPlanQueryParams {
    scope?: OperationalScope;
    search?: string;
    status?: LessonPlanStatus;
    term?: number;
    cohort_subject?: number;
    subject?: number;
    cohort?: number;
    session?: number;
    page?: number;
    page_size?: number;
    ordering?: string;
}

export type PlanningComplianceStatus =
    | 'COMPLETE'
    | 'PARTIAL'
    | 'MISSING'
    | 'OVERDUE'
    | 'NEEDS_REVIEW'
    | 'NOT_EXPECTED';

export interface PlanningEntityOption {
    id: number | null;
    name: string;
}

export interface LessonPlanComplianceSummary {
    total_instructors: number;
    complete: number;
    partial: number;
    missing: number;
    overdue: number;
}

export interface LessonPlanComplianceRow {
    instructor_id: number;
    instructor_name: string;
    instructor_email: string;
    subjects: PlanningEntityOption[];
    cohorts: PlanningEntityOption[];
    expected: number;
    submitted: number;
    missing: number;
    overdue: number;
    compliance_percentage: number;
    status: Exclude<PlanningComplianceStatus, 'NEEDS_REVIEW'>;
    status_label: string;
}

export interface LessonPlanComplianceResponse {
    window: {
        type: 'today' | 'week' | 'term';
        start_date: string;
        end_date: string;
    };
    summary: LessonPlanComplianceSummary;
    results: LessonPlanComplianceRow[];
    pagination: {
        count: number;
        next: number | null;
        previous: number | null;
    };
}

export interface LessonPlanComplianceQueryParams {
    term_id: number | string;
    window?: 'today' | 'week' | 'term';
    subject_id?: number | string;
    cohort_id?: number | string;
    search?: string;
    compliance?: LessonPlanComplianceRow['status'] | '';
    page?: number;
    page_size?: number;
    ordering?: string;
}

export interface PlannedOutcome {
    plugin: string;
    outcome_id: number;
    code: string;
    text: string;
    strand: string;
    sub_strand: string;
    strand_id?: number;
    sub_strand_id?: number;
    subject_profile_id?: number | null;
    status?: 'TAUGHT' | 'PARTIALLY_TAUGHT' | 'NOT_TAUGHT';
}

export interface ReferencePageInput {
    resource_title: string;
    author?: string;
    publisher?: string;
    edition?: string;
    year?: number | null;
    resource_type?: string;
    chapter?: string;
    topic_label?: string;
    page_start: number | '';
    page_end: number | '';
    notes?: string;
    keywords?: string[];
    strand_id?: number | null;
    strand_name?: string;
    sub_strand_id?: number | null;
    sub_strand_name?: string;
    outcome_id?: number | null;
    outcome_code?: string;
}

export interface ReferencePagePayload extends Omit<ReferencePageInput, 'page_start' | 'page_end'> {
    page_start: number;
    page_end: number;
}

export interface LessonPlanReferenceRecord {
    id: number;
    lesson_plan: number;
    reference_entry: number;
    reference_citation: string;
    resource_title: string;
    author?: string;
    publisher?: string;
    edition?: string;
    year?: number | null;
    resource_type?: string;
    chapter: string;
    topic_label: string;
    page_start: number;
    page_end: number;
    notes: string;
    keywords: string[];
    strand_id?: number | null;
    strand_name?: string;
    sub_strand_id?: number | null;
    sub_strand_name?: string;
    outcome_id?: number | null;
    outcome_code?: string;
    selected_by_ai: boolean;
    ai_reason: string;
    confidence: number;
    citation_snapshot: string;
    created_at: string;
}

export type LessonGenerationSource = 'ai' | 'ai_repaired' | 'fallback' | 'rule-based' | 'unknown';

export interface LessonDraftObjective {
    text: string;
    source_outcome_ids: number[];
}

export interface LessonDraftPhase {
    phase_type: 'INTRODUCTION' | 'DEVELOPMENT' | 'PRACTICE' | 'CONSOLIDATION' | 'CONCLUSION' | string;
    title: string;
    duration_minutes: number;
    teacher_actions: string[];
    learner_actions: string[];
    resources: string[];
    assessment_checks: string[];
    evidence_expected: string[];
}

export interface LessonDraftDifferentiation {
    support: string[];
    extension: string[];
}

export interface LessonDraftConclusion {
    teacher_actions: string[];
    learner_actions: string[];
    exit_evidence: string[];
}

export interface StructuredLessonDraft {
    title: string;
    objectives: LessonDraftObjective[];
    prior_knowledge: string;
    learning_resources: string[];
    phases: LessonDraftPhase[];
    differentiation: LessonDraftDifferentiation;
    conclusion: LessonDraftConclusion;
    selected_reference_entry_ids: number[];
}

export interface LessonPlan {
    id: number;
    organization: number | null;
    session: number | null;
    session_title: string | null;
    session_date: string | null;
    cohort_subject: number | null;
    cohort_subject_name: string | null;
    teacher: number | null;
    teacher_name: string | null;
    cohort: number | null;
    cohort_name: string | null;
    subject: number | null;
    subject_name: string | null;
    curriculum: number | null;
    curriculum_name: string | null;
    term: number | null;
    term_name: string | null;
    academic_year: number | null;
    academic_year_name: string | null;
    title: string;
    theme?: string;
    outcome_capture_mode?: 'MANUAL_OUTCOMES' | 'AI_REFLECTION';
    curriculum_scope?: CurriculumScope | Record<string, never>;
    status: LessonPlanStatus;
    content_revision: number;
    mutation?: { replayed: boolean; response_is_current: boolean };
    planned_outcomes: PlannedOutcome[];
    follow_up_selections: LessonFollowUpSelection[];
    follow_up_selection_revision?: number;
    supported_new_session_types: ScheduleLessonSessionType[];
    planned_date: string | null;
    planned_start_time: string | null;
    planned_end_time: string | null;
    objectives: string[];
    prior_knowledge: string | null;
    learning_resources: string[];
    introduction: string | null;
    lesson_development: string | null;
    learner_activities: string | null;
    assessment_strategy: string | null;
    differentiation: string | null;
    conclusion: string | null;
    reflection: string | null;
    generated_context: Record<string, unknown> | null;
    generated_draft_snapshot: Record<string, unknown> | null;
    references_snapshot: Array<Record<string, unknown>>;
    generated_by_ai: boolean;
    ai_provider: string | null;
    ai_model: string | null;
    ai_fallback_reason: string | null;
    generated_at: string | null;
    reviewed_at: string | null;
    used_at: string | null;
    selected_references: LessonPlanReferenceRecord[];
    created_at: string;
    updated_at: string;
}

export interface LessonFollowUpSelection {
    follow_up_id: number;
    selected_by_id: number;
    selected_at: string;
}

export interface SaveLessonFollowUpSelectionsPayload {
    operation_id: string;
    expected_revision: number;
    follow_up_ids: number[];
    follow_up_revisions: Record<string, number>;
}

export interface SaveLessonFollowUpSelectionsResponse {
    follow_up_selections: LessonFollowUpSelection[];
    revision: number;
    mutation: { replayed: boolean; response_is_current: boolean };
}

export interface LessonGapSuggestion {
    grouping_key: string;
    specific_skill: string;
    learning_outcome_id: number;
    reason: string;
    affected_learner_count: number;
    observed_denominator: number | null;
    follow_up_ids: number[];
    follow_up_revisions: Record<string, number>;
    already_planned: boolean;
}

export interface CurriculumScope {
    plugin: string;
    strand_id: number;
    strand_name: string;
    sub_strand_id: number;
    sub_strand_name: string;
}

export interface LessonPlanCreatePayload {
    cohort_subject: number;
    term: number;
    title: string;
    theme?: string;
    outcome_capture_mode?: 'MANUAL_OUTCOMES' | 'AI_REFLECTION';
    curriculum_scope?: CurriculumScope;
    planned_outcomes?: PlannedOutcome[];
    planned_date?: string | null;
    planned_start_time?: string | null;
    planned_end_time?: string | null;
    reference_pages: ReferencePagePayload[];
}

export interface LessonPlanUpdatePayload {
    operation_id?: string;
    expected_revision?: number;
    title?: string;
    theme?: string;
    outcome_capture_mode?: 'MANUAL_OUTCOMES' | 'AI_REFLECTION';
    curriculum_scope?: CurriculumScope;
    planned_outcomes?: PlannedOutcome[];
    planned_date?: string | null;
    planned_start_time?: string | null;
    planned_end_time?: string | null;
    objectives?: string[];
    prior_knowledge?: string;
    learning_resources?: string[];
    introduction?: string;
    lesson_development?: string;
    learner_activities?: string;
    assessment_strategy?: string;
    differentiation?: string;
    conclusion?: string;
    reference_pages?: ReferencePagePayload[];
}

export interface GenerateLessonPlanPayload {
    force_regenerate?: boolean;
    use_ai?: boolean;
}

export interface GenerateLessonPlanFromSessionPayload {
    session_id: number;
    force_regenerate?: boolean;
    use_ai?: boolean;
}

export interface GenerateLessonPlanResponse {
    detail: string;
    job_id: string;
    job_type: 'LESSON_PLAN' | 'SCHEME_OF_WORK';
    status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
    stage: string;
    label: string;
    progress_percent: number;
    target_model: string;
    target_object_id: number | null;
    result_payload: {
        created?: boolean;
        selected_references_count?: number;
        lesson_plan?: LessonPlan;
    };
    error_payload: Record<string, unknown>;
    duplicate?: boolean;
    reused?: boolean;
}

export type ScheduleLessonSessionType =
    | 'LESSON'
    | 'PRACTICAL';

export const SCHEDULE_LESSON_SESSION_TYPE_OPTIONS: Array<{
    value: ScheduleLessonSessionType;
    label: string;
}> = [
    { value: 'LESSON', label: 'Lesson' },
    { value: 'PRACTICAL', label: 'Practical' },
];

export interface ScheduleLessonPayload {
    session_date: string;
    start_time: string;
    end_time: string;
    session_type?: ScheduleLessonSessionType;
    venue?: string;
    description?: string;
    participating_cohort_subject_ids?: number[];
    practical_context?: SessionPracticalContext;
}

export interface ScheduleLessonFormData extends ScheduleLessonPayload {
    session_type: ScheduleLessonSessionType;
    venue: string;
    description: string;
    participating_cohort_subject_ids: number[];
}

export interface ScheduleLessonResponse {
    detail: string;
    lesson_plan: LessonPlan;
    session: Session;
}

export interface AvailableLessonPlanParticipatingCohortSubject {
    cohort_subject_id: number;
    cohort_id: number;
    cohort_name: string;
    cohort_level: string;
    academic_year: string | null;
    subject_id: number;
    subject_name: string;
    learner_count: number;
}

export interface AvailableLessonPlanParticipatingCohortsResponse {
    lesson_plan_id: number;
    source_cohort_subject: number | null;
    source_cohort_name: string | null;
    source_cohort_level: string | null;
    source_learner_count: number;
    subject: number | null;
    subject_name: string | null;
    results: AvailableLessonPlanParticipatingCohortSubject[];
}

export type LessonPlanAssignmentDraftResponse = PrepareAssignmentFromLessonPlanResponse;
export type LessonPlanPreparedAssignmentsResponse = PreparedAssignmentsForLessonPlanResponse;

export interface MarkUsedPayload {
    reflection: string;
}

export type ReviewLessonPlanPayload = Pick<
    LessonPlanUpdatePayload,
    | 'title'
    | 'objectives'
    | 'prior_knowledge'
    | 'learning_resources'
    | 'introduction'
    | 'lesson_development'
    | 'learner_activities'
    | 'assessment_strategy'
    | 'differentiation'
    | 'conclusion'
>;

export const LESSON_PLAN_STATUS_OPTIONS: Array<{
    value: LessonPlanStatus;
    label: string;
}> = [
    { value: 'DRAFT', label: 'Draft' },
    { value: 'GENERATED', label: 'Generated' },
    { value: 'REVIEWED', label: 'Reviewed' },
    { value: 'SCHEDULED', label: 'Scheduled' },
    { value: 'USED', label: 'Used' },
    { value: 'ARCHIVED', label: 'Archived' },
];

export function canMarkLessonPlanReviewed(status: LessonPlanStatus): boolean {
    return status === 'DRAFT' || status === 'GENERATED';
}

export function canScheduleLesson(status: LessonPlanStatus): boolean {
    return status === 'REVIEWED';
}

export function canPrepareAssignmentDraft(status: LessonPlanStatus): boolean {
    return status === 'REVIEWED' || status === 'SCHEDULED';
}

export function canMarkLessonPlanUsed(status: LessonPlanStatus): boolean {
    switch (status) {
        case 'DRAFT':
        case 'GENERATED':
        case 'REVIEWED':
        case 'SCHEDULED':
        case 'USED':
        case 'ARCHIVED':
        default:
            return false;
    }
}

export function canArchiveLessonPlan(status: LessonPlanStatus): boolean {
    return status !== 'ARCHIVED';
}

export function canRestoreLessonPlan(status: LessonPlanStatus): boolean {
    return status === 'ARCHIVED';
}
