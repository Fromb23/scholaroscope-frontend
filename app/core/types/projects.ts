export type ProjectDeploymentStatus =
  | 'DRAFT'
  | 'READY'
  | 'PUBLISHED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'FINALIZED'
  | 'ARCHIVED'
  | 'CANCELLED';

export interface ProjectAuthority {
  can_view: boolean;
  can_supervise: boolean;
  can_manage: boolean;
  can_publish: boolean;
  can_start: boolean;
  can_complete: boolean;
  can_administer: boolean;
  can_manage_groups: boolean;
  can_record_evidence: boolean;
  can_evaluate: boolean;
  can_finalize: boolean;
  can_update_checklist: boolean;
  can_cancel: boolean;
  can_export: boolean;
  can_reconcile_streams: boolean;
  can_reopen_for_late_evidence: boolean;
  allowed_actions: string[];
  blocked_reason_codes: Record<string, string>;
  evidence_window?: {
    original_deadline_at: string | null;
    accepted_under_reopening: boolean;
    reopening_id: number | null;
    closes_at: string | null;
    effective_closes_at: string | null;
    window_type: 'EXTENSION' | 'REOPENING' | null;
    is_after_original_deadline: boolean;
    late_without_authorization: boolean;
  };
}

export type ProjectCatalogueScope =
  | 'PLATFORM_OFFICIAL'
  | 'ORGANIZATION_CUSTOM'
  | 'LEGACY_UNCLASSIFIED';

export interface EligibleProjectTarget {
  id: number;
  cohort: { id: number; name: string };
  subject: { id: number; name: string };
  academic_year: number;
  deployment_exists: boolean;
  deployment_id: number | null;
  deployment_status: ProjectDeploymentStatus | null;
  can_deploy: boolean;
  deployment_blockers: Array<{ code: string; message: string }>;
  eligible_instructors: Array<{
    id: number;
    name: string;
    email: string;
    eligible: boolean;
  }>;
  requires_instructor_selection: boolean;
  auto_selected_instructor: {
    id: number;
    name: string;
    email: string;
    eligible: boolean;
  } | null;
}

export interface ProjectCatalogueAuthority {
  can_view: boolean;
  can_deploy: boolean;
  can_edit_definition: boolean;
  can_verify_official: false;
}

export type ProjectCatalogueAction = 'REGISTER' | 'DEPLOY' | 'VIEW_PROJECT' | 'VIEW_DEPLOYMENT';

export interface ProjectOfficialSchedule {
  official_starts_at: string | null;
  official_deadline_at: string | null;
  is_fixed_window: boolean;
}

export interface ProjectDeploymentState {
  state: 'NOT_DEPLOYED' | 'PARTIALLY_DEPLOYED' | 'FULLY_DEPLOYED';
  deployments: Array<{ id: number; cohort_subject: number; status: ProjectDeploymentStatus }>;
}

export interface ProjectTaskStep {
  id: number;
  parent: number | null;
  number: string;
  title: string;
  instructions: string;
  order: number;
}
export interface ProjectCriterion {
  id: number;
  code: string;
  description: string;
  maximum_marks: string;
  score_type: 'CONTINUOUS' | 'DISCRETE';
  score_options: Array<{ value: number | string; label?: string; description?: string }>;
  feedback_required: boolean;
  order: number;
  curriculum_mappings: Array<{
    provider_key: string;
    reference_type: string;
    reference_id: string;
    reference_snapshot: { code?: string; description?: string };
  }>;
}
export interface ProjectTask {
  id: number;
  code: string;
  title: string;
  instructions: string;
  order: number;
  maximum_marks: string;
  steps: ProjectTaskStep[];
  criteria: ProjectCriterion[];
  evidence_requirements: Array<{
    id: number;
    step: number | null;
    evidence_type: string;
    description: string;
    required: boolean;
  }>;
  curriculum_mappings: Array<Record<string, unknown>>;
  dependencies: Array<{ task: number; task_code: string; required_artifact_key: string }>;
}

export interface ProjectAdoption {
  id: number;
  decision: string;
  status: string;
  verified_at: string | null;
}
export interface ProjectDefinitionVersion {
  id: number;
  catalogue_scope: ProjectCatalogueScope;
  owning_organization: number | null;
  canonical_key: string;
  curriculum_key: string;
  authority_key: string;
  subject_key: string;
  level_key: string;
  assessment_year: number;
  assessment_code: string;
  version: number;
  title: string;
  summary: string;
  maximum_marks: string;
  collaboration_mode: string;
  submission_ownership: string;
  assessment_ownership: string;
  maximum_group_size: number | null;
  detailed_rubric_required: boolean;
  scoring_guide_referenced: boolean;
  status: string;
  verification_tier: string;
  definition_checksum: string;
  tasks: ProjectTask[];
  resources: Array<Record<string, string>>;
  safety_instructions: Array<{ instruction: string; required: boolean }>;
  administration_instructions: Array<{ instruction: string; required: boolean }>;
  source_provenance: Array<Record<string, unknown>>;
  aggregate_verification_count: number;
  organization_adoption: ProjectAdoption | null;
  eligible_cohort_subjects: EligibleProjectTarget[];
  authority: ProjectCatalogueAuthority;
  official_schedule: ProjectOfficialSchedule | null;
  adoption_state: string;
  deployment_state: ProjectDeploymentState;
  available_actions: ProjectCatalogueAction[];
  task_count: number;
}

export interface ProjectSchedule {
  status:
    | 'SCHEDULED'
    | 'NORMAL'
    | 'ATTENTION'
    | 'URGENT'
    | 'CRITICAL'
    | 'DUE_TODAY'
    | 'OVERDUE'
    | 'CLOSED';
  urgency: ProjectSchedule['status'];
  timezone: string;
  starts_at: string;
  deadline_at: string;
  total_duration_seconds: number;
  elapsed_duration_seconds: number;
  elapsed_percentage: number;
  remaining_seconds: number;
  remaining_calendar_days: number;
}

export interface ProjectDeploymentProgress {
  task_count: number;
  completed_task_count: number;
  expected_participant_task_count: number;
  coverage_basis: 'task_roster_groups_x_tasks' | 'active_learners_x_tasks';
  evidence_coverage: ProjectCoverage;
  evaluation_coverage: ProjectCoverage;
  evidence_count: number;
  evaluation_count: number;
}
export interface ProjectCompletionReadiness {
  ready: boolean;
  completed_tasks: number;
  total_tasks: number;
  outstanding_evidence: number;
  pending_evaluations: number;
  draft_class_observations: number;
  missing_required_work: number;
  deadline_state: 'OPEN' | 'OVERDUE';
  blockers: string[];
  consequences: string[];
}
export interface ProjectCoverage {
  covered: number;
  expected: number;
  percentage: number;
}
export interface ProjectDeployment {
  id: number;
  definition_version: number;
  definition?: ProjectDefinitionVersion;
  title: string;
  definition_checksum?: string;
  academic_year: number;
  cohort_subject: number;
  subject: { id: number; name: string; code: string };
  cohort: { id: number; name: string; level: string };
  administering_instructor: number;
  administering_instructor_name: string;
  scheduled_start: string;
  scheduled_end: string;
  starts_at: string | null;
  deadline_at: string | null;
  schedule: ProjectSchedule;
  submission_deadline: string | null;
  local_operational_instructions?: string;
  status: ProjectDeploymentStatus;
  published_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  finalized_at?: string | null;
  created_at?: string;
  participant_count: number;
  progress: ProjectDeploymentProgress;
  readiness: { state: string; incomplete_required_checklist_items: number[] };
  completion_readiness?: ProjectCompletionReadiness;
  task_executions?: Array<{
    id: number;
    task: number;
    status: string;
    started_at: string | null;
    submitted_at: string | null;
    finalized_at: string | null;
    group_set_revision: number | null;
    configuration_revision: number;
    eligible_group_ids: number[];
    authority: {
      can_activate: boolean;
      can_record_evidence: boolean;
      can_evaluate: boolean;
      blocked_reason_codes: Record<string, string>;
    };
    blocked_reason_codes: Record<string, string>;
    can_record_evidence: boolean;
    evidence_coverage: ProjectCoverage;
    evaluation_coverage: ProjectCoverage;
    coverage_basis: 'task_roster_groups' | 'active_learners';
  }>;
  administration?: {
    id: number;
    state: string;
    scheduled_start: string | null;
    scheduled_end: string | null;
    actual_start: string | null;
    actual_end: string | null;
    venue: string;
    lead_assessor: number;
  } | null;
  lifecycle_history?: Array<{ status: string; at: string }>;
  authority: ProjectAuthority;
}

export interface ProjectWorkspaceSummary {
  definition_version: number;
  title: string;
  subject: { id: number | null; name: string; code: string };
  level_key: string;
  pathway_key: string | null;
  assessment_year: number;
  adoption: {
    id: number;
    status: string;
    decision: string;
    adopted_at: string | null;
  } | null;
  stream_count: number;
  total_learner_count: number;
  lifecycle_summary: {
    status_counts: Partial<Record<ProjectDeploymentStatus, number>>;
    is_uniform: boolean;
  };
  progress: {
    completed_stream_task_count: number;
    expected_stream_task_count: number;
    percentage: number;
  };
  authority: {
    can_reconcile_streams: boolean;
    can_reopen_late_evidence: boolean;
    can_manage_evidence_window?: boolean;
  };
  deployments: ProjectDeployment[];
}

export interface ProjectMissingStream {
  cohort_subject: number | null;
  cohort_id: number;
  stream_name: string;
  subject_name: string;
  participant_count: number;
  eligible_instructors: Array<{
    id: number;
    name: string;
    email: string;
    eligible: boolean;
  }>;
  auto_selected_instructor: {
    id: number;
    name: string;
    email: string;
    eligible: boolean;
  } | null;
  requires_instructor_selection: boolean;
  eligible: boolean;
  already_registered: boolean;
  deployment_id: number | null;
  reason_code: string | null;
  warnings: Array<{ code: string; message: string }>;
  ready: boolean;
  message: string;
}

export interface ProjectParticipant {
  id: number;
  eligibility_revision: number;
  learner_lifecycle_version: number;
  deployment: number;
  learner: number;
  learner_name: string;
  inclusion_reason: string;
  included_at: string;
  is_late_addition: boolean;
  status: string;
  withdrawn_at: string | null;
  effective_from?: string | null;
  source_subject_enrollment?: number | null;
  catch_up_status?: 'NOT_REQUIRED' | 'TEACHER_DECISION_REQUIRED' | 'RESOLVED';
  catch_up_disposition?: ProjectCatchUpDisposition | '';
  catch_up_reviewed_by?: number | null;
  catch_up_reviewer_name?: string | null;
  catch_up_reviewed_at?: string | null;
  catch_up_reason?: string;
  catch_up_next_step?: string;
  catch_up_assignment_recipient?: number | null;
  catch_up_assessment?: number | null;
  catch_up_evidence_ids?: number[];
  catch_up_provenance?: Record<string, unknown>;
}
export interface ProjectEvaluationContext {
  definition_version_id: number;
  task_revision: number;
  group_set_revision: number | null;
  participant_revision: number;
  learner_lifecycle_version: number;
}

export type ProjectCatchUpDisposition =
  | 'CATCH_UP_WORK_PLANNED'
  | 'DIAGNOSTIC_ASSESSMENT_PLANNED'
  | 'EXISTING_EVIDENCE_REVIEWED'
  | 'NO_ADDITIONAL_WORK';

export interface ProjectCatchUpContext {
  scope: 'PROJECT';
  scope_message: string;
  prior_evidence_message: string;
  outcomes: Array<{
    id: number;
    code: string;
    description: string;
    instruction_state:
      | 'TAUGHT_BEFORE_ADMISSION'
      | 'TAUGHT_WHILE_ELIGIBLE_EXPOSURE_UNCONFIRMED'
      | 'CONFIRMED_EXPOSURE'
      | 'NOT_YET_TAUGHT';
    taught_before_admission: boolean;
    taught_while_eligible: boolean;
    confirmed_learner_exposure: boolean;
    class_session_dates: string[];
    valid_evidence: Array<{ id: number; observed_at: string; source_type: string | null }>;
  }>;
  tasks: Array<{
    execution_id: number;
    task_id: number;
    code: string;
    title: string;
    status: string;
    started_at: string | null;
    started_before_admission: boolean;
    prospectively_admitted: boolean;
  }>;
  catch_up_assignment_options: Array<{
    recipient_id: number;
    assignment_id: number;
    title: string;
    status: string;
  }>;
  diagnostic_assessment_options: Array<{
    id: number;
    name: string;
    status: string;
    assessment_date: string | null;
  }>;
}

export interface ProjectCatchUpReviewResponse {
  participant: ProjectParticipant;
  context: ProjectCatchUpContext;
}
export interface ProjectGroup {
  id: number;
  deployment: number;
  name: string;
  created_at: string;
  lifecycle_state: 'ACTIVE' | 'HISTORICAL';
  group_set_revision: number | null;
  dependency_state: {
    is_locked: boolean;
    evidence_count: number;
    evaluation_count: number;
  };
  members: Array<{
    id: number;
    participant: number;
    learner: number;
    learner_name: string;
    role: string;
    participation_status: string;
  }>;
  historical_members: Array<{
    id: number;
    participant: number;
    learner: number;
    learner_name: string;
    role: string;
    participation_status: string;
    left_at: string | null;
    is_historical: true;
  }>;
}
export interface ProjectEvidence {
  id: number;
  deployment: number;
  task: number;
  task_step: number | null;
  group: number | null;
  learner: number | null;
  evidence_type: string;
  file: string | null;
  structured_observation: Record<string, unknown>;
  submitted_at: string;
  observed_at: string;
  is_late_submission: boolean;
  original_deadline_at: string | null;
  accepted_under_reopening: boolean;
  acceptance_status: 'ON_TIME' | 'ACCEPTED_LATE' | 'AWAITING_AUTHORIZATION' | 'WITHDRAWN';
  officially_eligible: boolean;
  late_state: 'ON_TIME' | 'ACCEPTED_LATE' | 'AWAITING_AUTHORIZATION' | 'WITHDRAWN';
  authority: { can_authorize_late: boolean; locked_reason: string };
  reopening: number | null;
  attributed_participants: number[];
  content_hash: string;
  status: string;
  locked_at: string | null;
  retention_date: string | null;
  provenance: Record<string, unknown>;
  supersedes: number | null;
}
export type ProjectEvidenceTypeContract = Record<
  'individual' | 'group',
  Array<{ value: string; label: string }>
>;
export interface ProjectCriterionScore {
  id: number;
  criterion: number;
  awarded_marks: string;
  feedback: string;
}
export interface ProjectTaskEvaluation {
  id: number;
  deployment: number;
  task: number;
  participant: number;
  learner_name: string;
  task_title: string;
  task_maximum_marks: string;
  source_group: number | null;
  evaluator: number;
  status: string;
  teacher_feedback: string;
  derived_score: string;
  observed_at: string;
  finalized_at: string | null;
  evidence_projection_status: string;
  evidence_projection_warning: string;
  criterion_scores: ProjectCriterionScore[];
  evidence_ids: number[];
  evidence_count: number;
  project_total: string;
  created_at: string;
  updated_at: string;
  revision: number;
}
export interface ProjectResultSummary {
  participant: number;
  learner: number;
  learner_name: string;
  participation_status: string;
  project_score: string | number;
  finalized_task_count: number;
}
export interface ProjectChecklistItem {
  id: number;
  category: string;
  label: string;
  required: boolean;
  completed: boolean;
  completed_at: string | null;
}
export interface ProjectClassObservation {
  id: number;
  organization: number;
  deployment: number;
  task: number | null;
  task_title?: string | null;
  task_sequence?: number | null;
  author: number;
  author_name: string;
  comment: string;
  observed_at: string;
  status: 'DRAFT' | 'FINALIZED' | 'ARCHIVED';
  supersedes: number | null;
  amendment_reason: string;
  amendment_count?: number;
  finalized_at: string | null;
  archived_at: string | null;
  archived_by: number | null;
  archive_reason: string;
  authority: {
    can_edit: boolean;
    can_discard: boolean;
    can_finalize: boolean;
    can_amend: boolean;
    locked_reason: string;
    used_by_finalized_evaluation: boolean;
    projected_to_cbc: boolean;
  } | null;
  created_at: string;
  updated_at: string;
  revision: number;
}
export interface ProjectImportJob {
  id: number;
  catalogue_scope: 'ORGANIZATION_CUSTOM';
  original_filename: string;
  document_kind: string;
  uploaded_at: string;
  claimed_authority: string;
  claimed_curriculum: string;
  claimed_assessment_year: number | null;
  extraction_status: string;
  extraction_warnings: string[];
  extracted_draft: Record<string, unknown>;
  failure_code: string;
  safe_failure_message: string;
  confirmed_at: string | null;
}

export interface CreateProjectDeploymentPayload {
  definition_version: number;
  cohort_subject: number;
  academic_year: number;
  scheduled_start: string;
  scheduled_end: string;
  starts_at?: string;
  deadline_at?: string;
  submission_deadline?: string;
  local_operational_instructions?: string;
  administering_instructor?: number;
}
export interface RegisterOfficialProjectPayload {
  targets: Array<{
    cohort_subject: number;
    administering_instructor?: number;
  }>;
  starts_at: string;
  deadline_at: string;
  notes?: string;
}
export interface RegisterOfficialProjectResponse {
  adoption: {
    id: number;
    definition_version: number;
    status: string;
    adopted_at: string | null;
  };
  deployments: ProjectDeployment[];
  deployment?: ProjectDeployment;
}
export interface ProjectServerError {
  code?: string;
  message?: string;
  field_errors?: Record<string, string[]>;
  context?: Record<string, unknown>;
  correlation_id?: string;
}
export interface ProjectFilters {
  status?: string;
  subject?: number;
  cohort?: number;
  academic_year?: number;
  page?: number;
}
