import type { PaginatedResponse } from '@/app/core/types/api';
import type { ClientMutationFields } from '@/app/core/lib/clientMutationId';
import type { OperationalScope } from '@/app/core/lib/academicScope';

export type AssignmentStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
export type AssignmentDeliveryMode = 'INDIVIDUAL' | 'GROUP';
export type AssignmentGroupWorkflowMode = 'INSTRUCTOR_RECORDED' | 'LEARNER_SUBMISSION';
export type AssignmentEvaluationType = 'NUMERIC' | 'RUBRIC' | 'DESCRIPTIVE' | 'COMPETENCY';
export type AssignmentAttachmentPolicy = 'NONE' | 'OPTIONAL' | 'REQUIRED';
export type AssignmentEvidenceStatus = 'PENDING' | 'CREATED' | 'BLOCKED' | 'SKIPPED';
export type AssignmentLifecycleStage = 'PREPARING' | 'ISSUED' | 'REVIEWING' | 'STORED';
export type AssignmentLifecycleAction =
    | 'EDIT_ASSIGNMENT'
    | 'ISSUE_ASSIGNMENT'
    | 'DELETE_DRAFT'
    | 'MANAGE_GROUPS'
    | 'ADD_LEARNERS'
    | 'RECORD_SUBMISSION'
    | 'MARK_PARTICIPATION'
    | 'FINISH_LEARNER_WORK'
    | 'REVIEW_WORK'
    | 'RECORD_EVIDENCE'
    | 'REOPEN_LEARNER_WORK'
    | 'STORE_RECORD'
    | 'VIEW_RECORD'
    | 'RESTORE_TO_REVIEW'
    | 'RESTORE_EVIDENCE'
    | 'DELETE_ASSIGNMENT';
export type AssignmentLifecycleNextAction = AssignmentLifecycleAction | 'NONE';
export type AssignmentRecipientMode =
    | 'ALL_ACTIVE_COHORT_LEARNERS'
    | 'PRESENT_IN_SOURCE_SESSION'
    | 'EXPLICIT_STUDENTS'
    | 'none';
export type AssignmentEvidenceProjectionMode =
    | 'APPLY_TO_ALL_MEMBERS'
    | 'APPLY_WITH_OVERRIDES'
    | 'RECORD_ONLY';
export type AssignmentAutoGenerateMode =
    | 'BY_GROUP_COUNT'
    | 'BY_MEMBERS_PER_GROUP';
export type AssignmentGroupStudentSource =
    | 'ALL_ACTIVE_COHORT_SUBJECT_LEARNERS'
    | 'PRESENT_IN_SOURCE_SESSION'
    | 'EXPLICIT_STUDENTS';
export type AssignmentEligibleLearnersSource =
    | 'all'
    | 'all_subject_learners'
    | 'present_in_lesson';

export interface AssignmentCurriculumContext {
    source_session_id?: number | null;
    participating_cohort_subject_ids?: number[];
    participating_cohort_ids?: number[];
    participating_cohort_count?: number | null;
    [key: string]: unknown;
}

export interface AssignmentRecipientCreationResult {
    created: number;
    existing: number;
    created_count: number;
    existing_count: number;
    recipient_ids: number[];
}

export interface AssignmentLifecycleSummary {
    recipients_count: number;
    submissions_count: number;
    pending_review_count: number;
    awaiting_submission_count?: number;
    missing_count: number;
    groups_count: number;
    group_members_count: number;
    unresolved_participation_count: number;
    evidence_pending_count: number;
    evidence_blocked_count?: number;
    requires_attachments?: boolean;
    required_attachment_slots_count?: number;
    attachment_blocked_count?: number;
    attachment_blockers?: string[];
    assigned_learners_count?: number;
    not_applicable_joined_later_count?: number;
}

export interface AssignmentLifecycleState {
    stage: AssignmentLifecycleStage;
    teacher_stage_label: string;
    status: AssignmentStatus;
    marking_revision?: number;
    next_action: AssignmentLifecycleNextAction;
    next_action_label: string;
    next_action_description: string;
    ready_for_next_action: boolean;
    blocking_items: string[];
    warnings: string[];
    allowed_actions: AssignmentLifecycleAction[];
    summary: AssignmentLifecycleSummary;
    workflow_mode?: 'INDIVIDUAL' | AssignmentGroupWorkflowMode;
    deletion?: AssignmentDeletionState;
}

export interface AssignmentDeletionImpact {
    recipients: number;
    individual_submissions: number;
    group_submissions: number;
    evaluations: number;
    evidence_records: number;
    groups: number;
}

export interface AssignmentDeletionState {
    can_delete: boolean;
    requires_restore_to_review: boolean;
    requires_evidence_restore: boolean;
    blockers: string[];
    impact: AssignmentDeletionImpact;
}

export interface AssignmentRestoreEvidenceResponse {
    detail: string;
    assignment_id: number;
    restored_evaluation_count: number;
    restored_evidence_count: number;
    dirty_scope_count: number;
    deletion: AssignmentDeletionState;
}

export interface AssignmentDeleteRecordPayload extends ClientMutationFields {
    confirmation_title: string;
    reason?: string;
}

export interface AssignmentDeleteRecordResponse {
    detail: string;
    assignment_id: number;
    assignment_title: string;
    reason: string;
    impact: AssignmentDeletionImpact;
}

export interface AssignmentOutcome {
    id: number;
    assignment: number;
    outcome_key: string;
    outcome_label: string;
    plugin: string | null;
    weight: number;
    curriculum_context: Record<string, unknown>;
    created_at: string;
}

export interface AssignmentOutcomeCreatePayload {
    outcome_key: string;
    outcome_label: string;
    plugin?: string | null;
    weight?: number;
    curriculum_context?: Record<string, unknown>;
}

export interface AssignmentAttachmentSlot {
    key: string;
    label: string;
    required?: boolean;
    accepted_types?: string[];
    max_files?: number;
    source?: string;
}

export interface Assignment {
    id: number;
    organization: number;
    cohort_subject: number;
    cohort_id: number;
    cohort_name: string;
    subject_id: number;
    subject_name: string;
    curriculum_name: string;
    curriculum_type: string;
    instructor: number;
    instructor_name: string;
    instructor_email: string;
    title: string;
    instructions: string;
    starts_at: string | null;
    due_at: string | null;
    status: AssignmentStatus;
    marking_revision?: number;
    authoring_revision: number;
    audience_revision: number;
    delivery_mode: AssignmentDeliveryMode;
    group_workflow_mode?: AssignmentGroupWorkflowMode;
    evaluation_type: AssignmentEvaluationType;
    rubric_scale: number | null;
    rubric_scale_name: string | null;
    total_marks: number | null;
    requires_attachments: boolean;
    attachment_policy: AssignmentAttachmentPolicy;
    attachment_slots: AssignmentAttachmentSlot[];
    attachment_requirements_waived?: boolean;
    attachment_waiver_reason?: string;
    created_from_session: number | null;
    created_from_session_title: string | null;
    created_from_session_date: string | null;
    lesson_plan: number | null;
    lesson_plan_title: string | null;
    curriculum_context: AssignmentCurriculumContext;
    counts_in_official_reports: boolean;
    report_policy_snapshot: Record<string, unknown>;
    official_reporting_blocked_code: string;
    official_reporting_blocked_message: string;
    created_by: number | null;
    published_at: string | null;
    closed_at: string | null;
    created_at: string;
    updated_at: string;
    outcomes: AssignmentOutcome[];
    recipient_count: number;
    submission_count: number;
    reviewed_count: number;
    missing_count: number;
    recipients_count: number;
    submissions_count: number;
    evaluations_count: number;
    group_count: number;
    group_submission_count: number;
    group_evaluation_count: number;
    pending_review_count?: number;
    awaiting_submission_count?: number;
    /** Present only on the learner-safe assignment representation. */
    my_recipient?: AssignmentRecipient | null;
    my_submission?: AssignmentSubmission | null;
    my_evaluations?: LearnerAssignmentEvaluation[];
}

export interface AssignmentCreatePayload extends ClientMutationFields {
    operation_id?: string;
    expected_revision?: number;
    cohort_subject: number;
    term: number;
    title: string;
    instructions?: string;
    starts_at?: string | null;
    due_at?: string | null;
    delivery_mode?: AssignmentDeliveryMode;
    evaluation_type: AssignmentEvaluationType;
    rubric_scale?: number | null;
    total_marks?: number | null;
    created_from_session?: number | null;
    curriculum_context?: AssignmentCurriculumContext;
    outcomes?: AssignmentOutcomeCreatePayload[];
    recipient_mode?: AssignmentRecipientMode;
    student_ids?: number[];
    publish_now?: boolean;
    requires_attachments?: boolean;
    attachment_policy?: AssignmentAttachmentPolicy;
    attachment_slots?: AssignmentAttachmentSlot[];
    counts_in_official_reports?: boolean;
}

export interface PrepareAssignmentFromLessonPlanPayload extends ClientMutationFields {
    title?: string;
    instructions?: string;
    delivery_mode?: AssignmentDeliveryMode;
    due_at?: string | null;
    evaluation_type?: AssignmentEvaluationType;
    total_marks?: number | null;
    rubric_scale?: number | null;
    requires_attachments?: boolean;
    attachment_policy?: AssignmentAttachmentPolicy;
    attachment_slots?: AssignmentAttachmentSlot[];
}

export interface PrepareAssignmentFromLessonPlanResponse {
    detail: string;
    created: boolean;
    assignment: Assignment;
}

export interface PreparedAssignmentsForLessonPlanResponse {
    assignments: Assignment[];
    draft: Assignment | null;
    issued: Assignment[];
}

export type AssignmentTeachingTodaySource =
    | 'lesson_preparation'
    | 'session'
    | 'manual_assignment'
    | 'quick_follow_up';

export type AssignmentTeachingTodayReminderType =
    | 'ASSIGNMENT_DRAFT_READY_TO_ISSUE'
    | 'ASSIGNMENT_DUE_SOON'
    | 'ASSIGNMENT_OVERDUE_RESPONSES'
    | 'ASSIGNMENT_PENDING_REVIEW'
    | 'ASSIGNMENT_EVIDENCE_PENDING'
    | 'ASSIGNMENT_READY_TO_STORE';

export interface AssignmentTeachingTodayItem {
    assignment_id: number;
    title: string;
    cohort: { id: number; name: string };
    subject: { id: number; name: string };
    lesson_plan: { id: number; title: string } | null;
    source: AssignmentTeachingTodaySource;
    lifecycle_stage: AssignmentLifecycleStage;
    teacher_stage_label: string;
    next_action: AssignmentLifecycleNextAction;
    next_action_label: string;
    next_action_href: string;
    due_at: string | null;
    starts_at: string | null;
    urgency: 'normal' | 'due_soon' | 'overdue' | 'blocked';
    reminder_type: AssignmentTeachingTodayReminderType | null;
    counts: {
        recipients: number;
        submissions: number;
        pending_reviews: number;
        missing: number;
        evidence_pending: number;
        evidence_blocked?: number;
        assigned_learners?: number;
        not_applicable_joined_later?: number;
    };
    requires_attachments: boolean;
    has_cbc_outcomes: boolean;
    evidence_blocked: boolean;
    evidence_blocked_reason: string;
    ready_for_next_action: boolean;
    blocking_items: string[];
    warnings: string[];
    action_eligibility?: {
        initiate_prepared_work?: {
            allowed: boolean;
            reason: string | null;
        };
        reconcile_existing_work?: {
            allowed: boolean;
            reason: string | null;
        };
        read_historical_work?: {
            allowed: boolean;
            reason: string | null;
        };
    };
}

export interface AssignmentTeachingTodayResponse {
    items: AssignmentTeachingTodayItem[];
}

export interface AssignmentUpdatePayload {
    operation_id?: string;
    expected_revision?: number;
    cohort_subject?: number;
    term?: number;
    title?: string;
    instructions?: string;
    starts_at?: string | null;
    due_at?: string | null;
    delivery_mode?: AssignmentDeliveryMode;
    evaluation_type?: AssignmentEvaluationType;
    rubric_scale?: number | null;
    total_marks?: number | null;
    created_from_session?: number | null;
    curriculum_context?: AssignmentCurriculumContext;
    outcomes?: AssignmentOutcomeCreatePayload[];
    requires_attachments?: boolean;
    attachment_policy?: AssignmentAttachmentPolicy;
    attachment_slots?: AssignmentAttachmentSlot[];
    counts_in_official_reports?: boolean;
    attachment_requirements_waived?: boolean;
    attachment_waiver_reason?: string;
}

export interface AssignmentFilters {
    scope?: OperationalScope;
    term?: number;
    cohort?: number;
    subject?: number;
    cohort_subject?: number;
    instructor?: number;
    status?: AssignmentStatus;
    delivery_mode?: AssignmentDeliveryMode;
    evaluation_type?: AssignmentEvaluationType;
    starts_at_after?: string;
    starts_at_before?: string;
    due_at_after?: string;
    due_at_before?: string;
    search?: string;
    ordering?: string;
    page?: number;
    page_size?: number;
    authority_mode?: 'teaching' | 'supervision';
}

export type AssignmentRecipientStatus =
    | 'NOT_APPLICABLE_PRE_ENROLMENT'
    | 'ASSIGNED'
    | 'CATCH_UP_ASSIGNED'
    | 'SUBMITTED'
    | 'REVIEWED'
    | 'MISSING'
    | 'EXCUSED';

export interface AssignmentRecipient {
    id: number;
    assignment: number;
    student: number;
    student_name: string;
    admission_number: string;
    status: AssignmentRecipientStatus;
    status_display?: string;
    is_catch_up: boolean;
    applicability_reason: string;
    assigned_at: string;
    submitted_at: string | null;
    reviewed_at: string | null;
}

export interface AssignmentRecipientCreatePayload {
    assignment: number;
    student: number;
}

export interface AssignmentAudienceCommand {
    operation_id: string;
    expected_revision: number;
}

export interface AssignmentRecipientSelectionPayload extends AssignmentAudienceCommand {
    recipient_mode: Exclude<AssignmentRecipientMode, 'none'>;
    student_ids?: number[];
    catch_up?: boolean;
}

export interface AssignmentPublishPayload extends ClientMutationFields {
    operation_id?: string;
    expected_revision?: number;
    recipient_mode?: Exclude<AssignmentRecipientMode, 'none'>;
    student_ids?: number[];
}

export interface AssignmentPublishResponse {
    assignment: Assignment;
    recipients: AssignmentRecipientCreationResult;
}

export interface IssuePreparedAssignmentPayload extends ClientMutationFields {
    assignment_id: number;
    recipient_mode?: Exclude<AssignmentRecipientMode, 'none'>;
    student_ids?: number[];
}

export interface IssuePreparedAssignmentResponse {
    detail: string;
    assignment: Assignment;
    recipients: AssignmentRecipientCreationResult;
}

export interface AssignmentEligibleLearner {
    id: number;
    admission_number: string;
    full_name: string;
    email?: string;
    phone?: string;
    gender?: string;
}

export interface AssignmentEligibleLearnersParams {
    source?: AssignmentEligibleLearnersSource;
    exclude_grouped?: boolean;
}

export interface AssignmentEligibleLearnersResponse {
    assignment: number;
    cohort_subject: number;
    cohort: number;
    subject: number;
    source: string;
    created_from_session: number | null;
    attendance_required: boolean;
    students: AssignmentEligibleLearner[];
}

export type AssignmentSubmissionStatus =
    | 'SUBMITTED'
    | 'LATE'
    | 'RETURNED'
    | 'RESUBMITTED'
    | 'REVIEWED';

export interface AssignmentSubmission {
    id: number;
    assignment: number;
    student: number;
    student_name: string;
    recipient: number | null;
    submitted_at: string;
    text_response: string;
    attachment_metadata: unknown[];
    status: AssignmentSubmissionStatus;
    is_late: boolean;
    is_current?: boolean;
    created_at: string;
    updated_at: string;
}

export interface AssignmentSubmissionCreatePayload extends ClientMutationFields {
    assignment: number;
    student: number;
    text_response?: string;
    attachment_metadata?: unknown[];
}

export interface AssignmentEvaluation {
    id: number;
    submission: number;
    assignment: number;
    student: number;
    evaluated_by: number;
    evaluated_at: string;
    evaluation_type: AssignmentEvaluationType;
    numeric_score: number | null;
    rubric_level: number | null;
    rubric_level_code: string | null;
    rubric_level_label: string | null;
    narrative: string;
    competency_state: string | null;
    evidence_created: boolean;
    is_current?: boolean;
    evidence_record_id: number | null;
    evidence_status?: AssignmentEvidenceStatus;
    evidence_warning?: string;
    created_at: string;
    updated_at: string;
}

export interface LearnerAssignmentEvaluation {
    id: number;
    submission: number;
    assignment: number;
    student: number;
    evaluated_at: string;
    evaluation_type: AssignmentEvaluationType;
    numeric_score: number | null;
    rubric_level: number | null;
    rubric_level_code: string | null;
    rubric_level_label: string | null;
    narrative: string;
    competency_state: string | null;
}

export interface LearnerAssignmentOutcome {
    id: number;
    outcome_key: string;
    outcome_label: string;
    weight: number;
}

/** Minimized assignment representation containing only the caller's workflow rows. */
export interface LearnerAssignment {
    id: number;
    cohort_subject: number;
    cohort_id: number;
    cohort_name: string;
    subject_id: number;
    subject_name: string;
    curriculum_name: string;
    curriculum_type: string;
    instructor_name: string;
    title: string;
    instructions: string;
    starts_at: string | null;
    due_at: string | null;
    status: AssignmentStatus;
    delivery_mode: AssignmentDeliveryMode;
    evaluation_type: AssignmentEvaluationType;
    rubric_scale: number | null;
    rubric_scale_name: string | null;
    total_marks: number | null;
    created_from_session: number | null;
    created_from_session_title: string | null;
    created_from_session_date: string | null;
    requires_attachments: boolean;
    attachment_policy: AssignmentAttachmentPolicy;
    attachment_slots: AssignmentAttachmentSlot[];
    published_at: string | null;
    closed_at: string | null;
    outcomes: LearnerAssignmentOutcome[];
    my_recipient: AssignmentRecipient | null;
    my_submission: AssignmentSubmission | null;
    my_evaluations: LearnerAssignmentEvaluation[];
}

export interface AssignmentEvaluationCreatePayload extends ClientMutationFields {
    submission: number;
    evaluation_type: AssignmentEvaluationType;
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
}

export interface AssignmentEvaluationUpdatePayload {
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
}

export type AssignmentEvidenceBridgeStatus = 'created' | 'existing' | 'skipped';

export interface AssignmentEvidenceBridgeResponse {
    status: AssignmentEvidenceBridgeStatus;
    evidence_record_id: number | null;
    detail: string;
}

export type AssignmentEvidenceBridgePayload = ClientMutationFields;

export interface AssignmentEvaluationFilters {
    assignment?: number;
    student?: number;
    submission?: number;
    evaluation_type?: AssignmentEvaluationType;
    evidence_created?: boolean;
    page?: number;
    page_size?: number;
}

export interface AssignmentGroup {
    id: number;
    assignment: number;
    name: string;
    notes?: string;
    member_count?: number;
    submission_count?: number;
    evaluation_count?: number;
    latest_submission_at?: string | null;
    latest_submission_status?: AssignmentGroupSubmissionStatus | null;
    latest_evaluated_at?: string | null;
    members?: AssignmentGroupMember[];
    created_at: string;
    updated_at: string;
}

export type AssignmentGroupMemberParticipationStatus =
    | 'PARTICIPATED'
    | 'ABSENT'
    | 'DID_NOT_PARTICIPATE'
    | 'EXCUSED'
    | 'LATE_ADDED'
    | 'REMOVED';

export interface AssignmentGroupMember {
    id: number;
    assignment: number;
    group: number;
    student: number;
    student_name: string;
    admission_number: string;
    joined_at: string;
    participation_status: AssignmentGroupMemberParticipationStatus;
    participation_status_display: string;
    participation_note?: string;
    left_at?: string | null;
}

export interface AssignmentGroupCreatePayload extends AssignmentAudienceCommand {
    name: string;
    notes?: string;
    student_ids?: number[];
}

export interface AssignmentGroupUpdatePayload extends AssignmentAudienceCommand {
    name?: string;
    notes?: string;
}

export interface AssignmentGroupCreateResponse {
    created_count: number;
    existing_count: number;
    member_created_count: number;
    member_existing_count: number;
    groups: AssignmentGroup[];
}

export interface AssignmentGroupMemberCreatePayload extends AssignmentAudienceCommand {
    student_id: number;
}

export interface AssignmentGroupBulkMemberCreatePayload extends AssignmentAudienceCommand {
    student_ids: number[];
}

export interface AssignmentGroupBulkMemberCreateResponse {
    created_count: number;
    existing_count: number;
    group: AssignmentGroup;
}

export interface AssignmentGroupMemberParticipationPayload extends AssignmentAudienceCommand {
    participation_status: AssignmentGroupMemberParticipationStatus;
    participation_note?: string;
}

export interface AssignmentGroupMemberMovePayload extends AssignmentAudienceCommand {
    target_group_id: number;
}

export interface AssignmentAutoGenerateGroupsPayload extends AssignmentAudienceCommand {
    mode: AssignmentAutoGenerateMode;
    group_count?: number;
    members_per_group?: number;
    name_prefix?: string;
    student_ids?: number[];
    student_source?: AssignmentGroupStudentSource;
    balance_gender?: boolean;
    shuffle?: boolean;
    seed?: number | null;
    replace_existing?: boolean;
}

export interface AssignmentAutoGenerateGroupsResponse {
    created_count: number;
    member_created_count: number;
    groups: AssignmentGroup[];
}

export interface AssignmentGroupReuseSource {
    id: number;
    title: string;
    starts_at: string | null;
    due_at: string | null;
    created_at: string;
    group_count: number;
    group_submission_count: number;
    group_evaluation_count: number;
    created_from_session: number | null;
    created_from_session_title: string | null;
    created_from_session_date: string | null;
}

export interface AssignmentGroupCopyFromPayload extends AssignmentAudienceCommand {
    expected_source_revision: number;
    source_assignment_id: number;
    replace_existing?: boolean;
}

export interface AssignmentGroupCopyFromResponse {
    created_count: number;
    member_created_count: number;
    skipped_count: number;
    groups: AssignmentGroup[];
}

export type AssignmentGroupSubmissionStatus = AssignmentSubmissionStatus;

export interface AssignmentGroupSubmission {
    id: number;
    group: number;
    assignment: number;
    group_name: string;
    submitted_at: string;
    text_response: string;
    attachment_metadata: unknown[];
    source: 'HISTORICAL_UNKNOWN' | 'LEARNER_SUBMITTED' | 'INSTRUCTOR_RECORDED' | 'SYSTEM_COMPATIBILITY';
    status: AssignmentGroupSubmissionStatus;
    is_current?: boolean;
    created_at: string;
    updated_at: string;
    is_late?: boolean;
}

export interface AssignmentGroupSubmissionCreatePayload extends ClientMutationFields {
    text_response?: string;
    attachment_metadata?: unknown[];
}

export interface AssignmentGroupMemberEvaluationOverride {
    id: number;
    group_member?: number | null;
    student: number;
    student_id?: number;
    student_name: string;
    admission_number: string;
    evaluation_type?: AssignmentEvaluationType | null;
    numeric_score?: number | null;
    rubric_level?: number | null;
    rubric_level_code?: string | null;
    rubric_level_label?: string | null;
    narrative?: string;
    competency_state?: string | null;
    exclude_from_evidence?: boolean;
    created_at: string;
    updated_at: string;
}

export interface AssignmentGroupMemberEvaluationOverridePayload {
    group_member?: number;
    student_id?: number;
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
    exclude_from_evidence?: boolean;
}

export interface AssignmentGroupEvaluation {
    id: number;
    group_submission: number;
    assignment: number;
    group: number;
    group_name: string;
    evaluated_by: number;
    evaluated_at: string;
    evaluation_type: AssignmentEvaluationType;
    numeric_score: number | null;
    rubric_level: number | null;
    rubric_level_code: string | null;
    rubric_level_label: string | null;
    narrative: string;
    competency_state: string | null;
    review_status: 'DRAFT' | 'COMPLETED';
    projection_mode: AssignmentEvidenceProjectionMode;
    is_current?: boolean;
    member_overrides?: AssignmentGroupMemberEvaluationOverride[];
    evidence_created?: boolean;
    evidence_record_ids?: number[];
    evidence_status?: AssignmentEvidenceStatus;
    evidence_warning?: string;
    created_at: string;
    updated_at: string;
}

export interface AssignmentGroupEvaluationCreatePayload extends ClientMutationFields {
    group_submission: number;
    evaluation_type?: AssignmentEvaluationType;
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
    projection_mode?: AssignmentEvidenceProjectionMode;
    member_overrides?: AssignmentGroupMemberEvaluationOverridePayload[];
}

export interface AssignmentGroupEvaluationUpdatePayload {
    evaluation_type?: AssignmentEvaluationType;
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
    projection_mode?: AssignmentEvidenceProjectionMode;
    member_overrides?: AssignmentGroupMemberEvaluationOverridePayload[];
}

export interface AssignmentGroupWorkReviewPayload extends ClientMutationFields {
    operation_id?: string;
    expected_revision?: number;
    action: 'SAVE_DRAFT' | 'COMPLETE';
    evaluation_type?: AssignmentEvaluationType;
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
    projection_mode?: AssignmentEvidenceProjectionMode;
    member_overrides?: AssignmentGroupMemberEvaluationOverridePayload[];
    participation?: Array<{
        group_member: number;
        participation_status: AssignmentGroupMemberParticipationStatus;
        participation_note?: string;
    }>;
}

export interface AssignmentGroupWorkReviewResult {
    group: AssignmentGroup;
    submitted_group_work: AssignmentGroupSubmission | null;
    evaluation: AssignmentGroupEvaluation | null;
    created_compatibility_record: boolean;
    marking_revision?: number;
    mutation?: AssignmentBulkReviewResponse['mutation'];
}

export interface AssignmentBulkReviewPayload extends ClientMutationFields {
    operation_id?: string;
    expected_revision: number;
    submission_ids?: number[];
    group_submission_ids?: number[];
    evaluation_type: AssignmentEvaluationType;
    numeric_score?: number | null;
    rubric_level?: number | null;
    narrative?: string;
    competency_state?: string | null;
    projection_mode?: AssignmentEvidenceProjectionMode;
    member_overrides?: AssignmentGroupMemberEvaluationOverridePayload[];
}

export interface AssignmentBulkReviewResponse {
    delivery_mode: AssignmentDeliveryMode;
    affected_count: number;
    evaluations: Array<AssignmentEvaluation | AssignmentGroupEvaluation>;
    marking_revision: number;
    mutation: {
        operation_id: string;
        replayed: boolean;
        accepted_revision: number;
        current_revision: number;
        response_is_current: boolean;
        receipt_guaranteed_until: string;
    };
}

export interface AssignmentGroupEvaluationFilters {
    assignment?: number;
    group?: number;
    group_submission?: number;
    evaluation_type?: AssignmentEvaluationType;
    projection_mode?: AssignmentEvidenceProjectionMode;
    page?: number;
    page_size?: number;
}

export type AssignmentGroupEvidenceBridgeStatus = 'created' | 'existing' | 'skipped';

export interface AssignmentGroupEvidenceBridgeResponse {
    status: AssignmentGroupEvidenceBridgeStatus;
    created_count: number;
    existing_count: number;
    skipped_count: number;
    evidence_record_ids: number[];
    skipped_member_ids: number[];
    detail: string;
}

export type AssignmentGroupEvidenceBridgePayload = ClientMutationFields;

export type AssignmentListResponse = Assignment[] | PaginatedResponse<Assignment>;
export type AssignmentRecipientListResponse =
    | AssignmentRecipient[]
    | PaginatedResponse<AssignmentRecipient>;
export type AssignmentSubmissionListResponse =
    | AssignmentSubmission[]
    | PaginatedResponse<AssignmentSubmission>;
export type AssignmentEvaluationListResponse =
    | AssignmentEvaluation[]
    | PaginatedResponse<AssignmentEvaluation>;
export type AssignmentGroupListResponse =
    | AssignmentGroup[]
    | PaginatedResponse<AssignmentGroup>;
export type AssignmentGroupReuseSourceListResponse =
    | AssignmentGroupReuseSource[]
    | PaginatedResponse<AssignmentGroupReuseSource>;
export type AssignmentGroupSubmissionListResponse =
    | AssignmentGroupSubmission[]
    | PaginatedResponse<AssignmentGroupSubmission>;
export type AssignmentGroupEvaluationListResponse =
    | AssignmentGroupEvaluation[]
    | PaginatedResponse<AssignmentGroupEvaluation>;
