import { apiClient } from '@/app/core/api/client';
import type { PlacementCatalogue } from './placementSetupFields';

export type PlacementSchool = { id: number } | { reference_code: string; name: string; address?: string };

export type ConfigurationAction =
  | 'curriculum' | 'year' | 'term' | 'calendar_event' | 'complete_term_setup'
  | 'cohort' | 'cohort_curriculum' | 'subject' | 'class_subject' | 'learner'
  | 'cohort_enrollment' | 'subject_enrollment' | 'instructor_assignment' | 'validate';

export interface PlacementSnapshot {
  placement_id: number;
  environment_id: number;
  school_name: string;
  revision: number;
  validated_at: string | null;
  activated_at: string | null;
  resources: Record<string, Array<Record<string, unknown>>>;
  truncated_resources: string[];
}

export interface PlacementCommand {
  operation_id: string;
  expected_revision: number;
}

export interface PlacementReceipt {
  placement_id?: number;
  mutation?: { replayed: boolean };
}

export interface TeachingContext {
  placementId: number;
  classSubjectId: number;
  termId: number;
}

export type TeachingResource =
  | 'portfolio_scheme' | 'portfolio_entry' | 'outcome' | 'rubric' | 'participants' | 'entry_detail' | 'schedule' | 'reflection'
  | 'capabilities' | 'scheme' | 'scheme_application' | 'scheme_entry' | 'lesson'
  | 'session' | 'assessment' | 'assignment' | 'submission' | 'attendance'
  | 'scores' | 'evidence' | 'progress' | 'practical_evidence' | 'coverage';

export type TeachingAction =
  | 'school_year_select' | 'scheme_plan' | 'scheme_create' | 'scheme_apply'
  | 'scheme_entry_update' | 'scheme_lifecycle' | 'lesson_create' | 'lesson_update'
  | 'lesson_review' | 'lesson_schedule' | 'session_start' | 'session_complete'
  | 'session_cancel' | 'session_reschedule' | 'session_outcomes' | 'session_reflection'
  | 'attendance_save' | 'assessment_create' | 'assessment_activate'
  | 'assessment_finalize' | 'assessment_scores' | 'assignment_create'
  | 'assignment_publish' | 'assignment_close' | 'assignment_response'
  | 'assignment_review' | 'cbc_evidence' | 'practical_evidence';

export interface TeachingPage<T> {
  environment_id: number;
  results: T[];
  next_after: number | null;
}

export interface TeachingReceipt extends PlacementReceipt {
  id?:number;
  acceptance?:string;
  capacity?:number;
  planned_use?:number;
  progression?:Array<{topic:string;focus:string}>;
  carry_forward?:Array<{topic:string;lessons:number}>;
}

export interface TeachingCapabilities {
  environment_id: number;
  commands: TeachingAction[];
  restricted: Record<string, string>;
}

const placementPath = (id: number) => `/teaching-practice/placements/${id}/`;
const teachingPath = (context: TeachingContext) => `${placementPath(context.placementId)}teaching/`;

export const placementAPI = {
  begin: async (enrollmentId: number, school: PlacementSchool) =>
    (await apiClient.post<{ placement_id: number; environment_id: number }>(
      '/teaching-practice/placements/', { enrollment_id: enrollmentId, school },
    )).data,
  snapshot: async (placementId: number) =>
    (await apiClient.get<PlacementSnapshot>(placementPath(placementId))).data,
  configure: async (placementId: number, command: PlacementCommand & { action: ConfigurationAction; data: Record<string, unknown> }) =>
    (await apiClient.post<PlacementReceipt>(`${placementPath(placementId)}configure/`, command)).data,
  activate: async (placementId: number, command: PlacementCommand) =>
    (await apiClient.post<PlacementReceipt>(`${placementPath(placementId)}activate/`, command)).data,
  reassign: async (placementId: number, command: PlacementCommand & { school: PlacementSchool; reason: string }) =>
    (await apiClient.post<PlacementReceipt>(`${placementPath(placementId)}reassign/`, command)).data,
  catalogue: async (placementId: number, curriculumId: number) =>
    (await apiClient.get<PlacementCatalogue>(`${placementPath(placementId)}catalogue/${curriculumId}/`)).data,
  roster: async (placementId: number, cohortId: number) =>
    (await apiClient.get(`${placementPath(placementId)}roster/${cohortId}/`)).data,
};

export const placementTeachingAPI = {
  capabilities: async (context: TeachingContext) =>
    (await apiClient.get<TeachingCapabilities>(teachingPath(context), { params: {
      class_subject_id: context.classSubjectId, term_id: context.termId, resource: 'capabilities',
    } })).data,
  read: async <T>(context: TeachingContext, resource: Exclude<TeachingResource, 'capabilities' | 'coverage'>, after = 0, parentId?: number) =>
    (await apiClient.get<TeachingPage<T>>(teachingPath(context), { params: {
      class_subject_id: context.classSubjectId, term_id: context.termId, resource, after, ...(parentId ? { parent_id: parentId } : {}),
    } })).data,
  coverage: async (context: TeachingContext) =>
    (await apiClient.get<{environment_id:number; class_subject_id:number; evidence_coverage:{covered:number;total:number;percent:number}}>(teachingPath(context), { params: {
      class_subject_id: context.classSubjectId, term_id: context.termId, resource: 'coverage',
    } })).data,
  command: async (context: TeachingContext, command: PlacementCommand & { action: TeachingAction; data: Record<string, unknown> }) =>
    (await apiClient.post<TeachingReceipt>(teachingPath(context), {
      class_subject_id: context.classSubjectId,
      term_id: context.termId,
      ...command,
    })).data,
};
