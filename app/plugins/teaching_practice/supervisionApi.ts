import { apiClient } from '@/app/core/api/client';
import type { TPPeriod } from './api';
import type { Command, Fields } from './TPControls';

export type Page<T> = { results: T[]; next_after?: number | null; truncated?: boolean };
export type Target = {
  period: number;
  placement: number;
  enrollment: number;
  view: 'self' | 'history' | 'assigned';
};
export type RosterRow = {
  id: number;
  name: string;
  registration_number: string;
  campus: string;
  teaching_subjects: string[];
  county: string;
  constituency: string;
  zone_id: number | null;
  region_id: number | null;
  enrollment_status: string;
  placement_id: number | null;
  school: string | null;
  assigned: boolean;
  placement_readiness: string;
  supervision_status: string;
  completed_visits: number;
  finalized_evaluation_revisions: number;
  portfolio_submitted: boolean;
};
export type Filters = {
  search?: string;
  region_id?: number;
  zone_id?: number;
  unassigned?: boolean;
  historical?: boolean;
};
type Named = { id: number; name: string; code: string };
type Supervisor = {
  id: number;
  scope: 'PERIOD' | 'REGION' | 'ZONE' | 'PARTICIPANT';
  supervisor_name_snapshot: string;
};
type Retained = {
  id: number;
  school_name_snapshot: string;
  enrollment_id: number;
  status: string;
  starts_at: string;
};
type Discovery = {
  periods: TPPeriod;
  lecturers: { id: number; display_name_snapshot: string };
  mine: Retained & { enrollment__period_id: number; enrollment__period__name: string };
  history: Retained;
  classes: {
    id: number;
    cohort__name: string;
    cohort__stream: string;
    subject__name: string;
    cohort__academic_year__name: string;
  };
  terms: { id: number; name: string; start_date: string; end_date: string };
  responsibilities: { id: number; scope: string; starts_at: string };
  history_areas: Discovery['areas'];
  areas: { id: number; name: string; region_id: number; region__name: string };
};
type Configuration = {
  regions: Named;
  zones: Named & { region_id: number };
  rules: { id: number; county: string; constituency: string; zone_id: number };
  assignments: Supervisor & {
    supervisor_id: number;
    region_id: number | null;
    zone_id: number | null;
    enrollment_id: number | null;
    starts_at: string;
    ends_at: string | null;
    revoked_at: string | null;
  };
};
export type Rubric = {
  reference?: string;
  version?: string;
  criteria?: { key: string; label: string; options: string[] }[];
};
export type Visit = {
  id: number;
  assignment_id: number;
  placement_id: number;
  status: string;
  revision: number;
  observation_notes?: string;
  scheduled_start: string | null;
  scheduled_end: string | null;
  observed_start: string | null;
  observed_end: string | null;
};
export type Evaluation = {
  id: number;
  supervision_id: number;
  version: number;
  revision: number;
  author_name: string;
  feedback: string;
  rubric_snapshot: Rubric;
  responses: Record<string, string>;
  observations: Record<string, string>;
  correction_reason: string;
  finalized_at: string | null;
  released_at: string | null;
};
export type ArtifactKind =
  | 'scheme'
  | 'scheme_application'
  | 'scheme_entry'
  | 'lesson'
  | 'session'
  | 'reflection'
  | 'assessment'
  | 'assignment';
export type Artifact = {
  kind: ArtifactKind;
  id: number;
  class_subject_id: number;
  term_id: number;
};
export type EvidenceKind = ArtifactKind | 'attendance' | 'coverage';
export type Evidence = {
  id?: number;
  title?: string;
  name?: string;
  status?: string;
  lesson?: number;
  lesson_learning_outcomes?: string;
  scheme_id?: number;
  session_id?: number;
  count?: number;
  learning_outcome_id?: number;
  evidence_count?: number;
  session_date?: string;
  session_type?: string;
  assessment_date?: string;
  reflection_text?: string;
  instructions?: string;
  description?: string;
  total_marks?: number;
  starts_at?: string;
  due_at?: string;
  objective_snapshot?: { text?: string };
  introduction?: string;
  lesson_development?: string;
  learner_activities?: string;
  assessment_strategy?: string;
  conclusion?: string;
  objectives?: string[];
  learning_resources?: string[];
  planned_outcomes?: { text?: string }[];
  taught_outcomes?: { text?: string; status?: string }[];
};
type Records = {
  supervisors: Supervisor;
  visits: Visit;
  evaluations: Evaluation;
  portfolios: {
    id: number;
    version: number;
    submitted_at: string;
    content: string;
    artifacts: (Artifact & { snapshot: Evidence })[];
  };
};
type Progress = {
  completed_visits: number;
  scheduled_visits: number;
  released_evaluation_revisions: number;
  latest_portfolio_version: number | null;
};
export type Allocate =
  'region' | 'zone' | 'rule' | 'allocate' | 'auto_allocate' | 'assign' | 'revoke' | 'rubric';
export type Professional = 'supervisions' | 'evaluations' | 'portfolios';
type Receipt = {
  mutation?: { replayed: boolean };
  allocated?: number[];
  unchanged?: number[];
  cancelled_pending_visits?: number;
};
const discovery = '/teaching-practice/supervision-discovery/';
const base = (period: number) => '/teaching-practice/periods/' + period + '/';
const placement = (t: Target) => base(t.period) + 'placements/' + t.placement + '/';
const read = async <T>(url: string, params: Fields) =>
  (await apiClient.get<T>(url, { params })).data;
const post = async (url: string, body: Fields) => (await apiClient.post<Receipt>(url, body)).data;
export const oversightAPI = {
  discover: <K extends keyof Discovery>(resource: K, params: Fields, after: number) =>
    read<Page<Discovery[K]>>(discovery, { resource, ...params, after }),
  policy: (period_id: number) =>
    read<{ rubric: Rubric }>(discovery, { period_id, resource: 'policy' }),
  config: <K extends keyof Configuration>(period: number, resource_name: K, after: number) =>
    read<Page<Configuration[K]>>(base(period) + 'allocation/', { resource_name, after }),
  roster: (period: number, filters: Filters, after: number) =>
    read<Page<RosterRow>>(base(period) + 'supervision-roster/', { ...filters, after }),
  records: <K extends keyof Records>(t: Target, resource: K, after: number) =>
    read<Page<Records[K]>>(placement(t) + 'supervision-records/', {
      resource,
      after,
      historical: t.view === 'history',
    }),
  progress: (t: Target) =>
    read<Progress>(placement(t) + 'supervision-records/', {
      resource: 'progress',
      historical: t.view === 'history',
    }),
  evidence: (
    t: Target,
    class_subject_id: number,
    term_id: number,
    resource: EvidenceKind,
    after: number,
  ) =>
    read<Page<Evidence>>(placement(t) + 'evidence/', {
      class_subject_id,
      term_id,
      resource,
      after,
    }),
  allocate: (period: number, { action, operation_id, data }: Command<Allocate>) =>
    post(base(period) + 'allocation/', { action, operation_id, data }),
  professional: (
    t: Target,
    { action, data, operation_id, expected_revision }: Command<Professional>,
  ) => {
    const url = base(t.period);
    if (action === 'portfolios')
      return post(url + 'portfolios/', { ...data, placement_id: t.placement, operation_id });
    if (action === 'supervisions')
      return post(url + 'supervisions/', {
        ...data,
        placement_id: t.placement,
        operation_id,
        expected_revision,
      });
    if (action === 'evaluations')
      return post(url + 'evaluations/', { ...data, operation_id, expected_revision });
    throw new Error('Unknown professional record');
  },
};
