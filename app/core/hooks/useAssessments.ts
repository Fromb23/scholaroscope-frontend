// app/core/hooks/useAssessments.ts
//
// Owns all assessment server state and mutations.
// No API calls outside this file. No any. No business logic in pages.

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  assessmentAPI,
  assessmentScoreAPI,
  rubricScaleAPI,
} from '../api/assessments';
import { getDefaultAssessmentParticipationMode } from '@/app/core/lib/assessmentParticipation';
import {
  Assessment,
  AssessmentDetailResponse,
  AssessmentGovernance,
  AssessmentObjectiveSource,
  AssessmentParticipationMode,
  AssessmentScore,
  AssessmentScoreDraft,
  AssessmentScoreStatus,
  AssessmentStatus,
  RubricScale,
  RubricScaleDetail,
  BulkScoreData,
  BulkScoreResponse,
  StudentScoresResponse,
  AssessmentReviewSummary,
} from '../types/assessment';
import { PaginatedResponse } from '@/app/core/types/api';
import { ApiError, resolveErrorMessage } from '../types/errors';
import { resolveAppError } from '@/app/core/errors';
import { withOperationalScope, type OperationalScope } from '@/app/core/lib/academicScope';
import { useAuth } from '@/app/context/AuthContext';
import { useQueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '@/app/core/lib/queryKeys';

// ── Helper ────────────────────────────────────────────────────────────────


function unwrapList<T>(data: T[] | PaginatedResponse<T>): T[] {
  return Array.isArray(data) ? data : data?.results ?? [];
}

function unwrapCount<T>(data: T[] | PaginatedResponse<T>): number {
  return Array.isArray(data) ? data.length : data?.count ?? data?.results?.length ?? 0;
}

// ── useAssessments ────────────────────────────────────────────────────────

export const useAssessments = (params?: {
  scope?: OperationalScope;
  term?: number;
  cohort_subject?: number;
  assessment_type?: string;
  governance?: AssessmentGovernance | string;
  evaluation_type?: string;
  status?: AssessmentStatus;
  authority_mode?: 'teaching' | 'supervision';
  enabled?: boolean;
}) => {
  const queryClient = useQueryClient();
  const { activeOrg, activeOperatingContext, workspaceGeneration } = useAuth();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const enabled = params?.enabled ?? true;
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const assessmentFilters = useMemo(
    () => {
      const filters = withOperationalScope({
        scope: params?.scope,
        term: params?.term,
        cohort_subject: params?.cohort_subject,
        assessment_type: params?.assessment_type,
        governance: params?.governance,
        evaluation_type: params?.evaluation_type,
        status: params?.status,
        authority_mode: params?.authority_mode,
      });

      return {
        ...filters,
        __cache_scope: `${activeOrg?.id ?? 'none'}:${activeOperatingContext ?? 'none'}:${workspaceGeneration}`,
      };
    },
    [
      activeOperatingContext,
      activeOrg?.id,
      params?.scope,
      params?.term,
      params?.cohort_subject,
      params?.assessment_type,
      params?.governance,
      params?.evaluation_type,
      params?.status,
      params?.authority_mode,
      workspaceGeneration,
    ]
  );

  const fetchAssessments = useCallback(async () => {
    if (!enabled) {
      setAssessments([]);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { __cache_scope: _cacheScope, ...requestFilters } = assessmentFilters;
      void _cacheScope;
      const data = await assessmentAPI.getAll(requestFilters);
      setAssessments(unwrapList(data));
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch assessments'));
    } finally {
      setLoading(false);
    }
  }, [assessmentFilters, enabled]);

  useEffect(() => {
    void fetchAssessments();
  }, [fetchAssessments]);

  const createAssessment = async (data: Partial<Assessment>): Promise<Assessment> => {
    const created = await assessmentAPI.create(data);
    setAssessments(prev => [created, ...prev]);
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return created;
  };

  const updateAssessment = async (id: number, data: Partial<Assessment>): Promise<Assessment> => {
    const updated = await assessmentAPI.update(id, data);
    setAssessments(prev => prev.map(a => a.id === id ? updated : a));
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const deleteAssessment = async (id: number): Promise<void> => {
    await assessmentAPI.delete(id);
    setAssessments(prev => prev.filter(a => a.id !== id));
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  };

  return {
    assessments, loading, error,
    refetch: fetchAssessments,
    createAssessment, updateAssessment, deleteAssessment,
  };
};

// ── useOpenAssessmentsForStudent ──────────────────────────────────────────

export const useOpenAssessmentsForStudent = (
  studentId: number | null,
  options?: { enabled?: boolean }
) => {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabled = (options?.enabled ?? true)
    && Number.isInteger(studentId)
    && Number(studentId) > 0;

  const fetchAssessments = useCallback(async () => {
    if (!enabled || !studentId) {
      setAssessments([]);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await assessmentAPI.getOpenForStudent(studentId);
      const openAssessments = unwrapList(data).filter(
        (assessment) => assessment.status === AssessmentStatus.ACTIVE && assessment.can_score !== false
      );
      setAssessments(openAssessments);
    } catch (err) {
      setAssessments([]);
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch open assessments'));
    } finally {
      setLoading(false);
    }
  }, [enabled, studentId]);

  useEffect(() => {
    void fetchAssessments();
  }, [fetchAssessments]);

  return {
    assessments,
    loading,
    error,
    refetch: fetchAssessments,
  };
};

// ── useAssessmentDetail ───────────────────────────────────────────────────

export const useAssessmentDetail = (assessmentId: number | null) => {
  const queryClient = useQueryClient();
  const [assessment, setAssessment] = useState<AssessmentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchAssessment = useCallback(async () => {
    if (!assessmentId) { setLoading(false); return; }
    try {
      setLoading(true);
      const data = await assessmentAPI.getById(assessmentId);
      setAssessment(data);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch assessment'));
    } finally {
      setLoading(false);
    }
  }, [assessmentId]);

  useEffect(() => { void fetchAssessment(); }, [fetchAssessment]);

  const applyScoreRevision = (revision: number | undefined) => {
    if (revision === undefined) return;
    setAssessment(previous => previous ? { ...previous, score_revision: revision } : null);
  };

  const activateAssessment = async (): Promise<void> => {
    if (!assessmentId) return;
    const updated = await assessmentAPI.activate(assessmentId);
    setAssessment(prev => prev ? { ...prev, ...updated } : null);
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  };

  const finalizeAssessment = async (
    options?: { finalize_unresolved_absent?: boolean }
  ): Promise<void> => {
    if (!assessmentId) return;
    setFinalizing(true);
    try {
      const updated = await assessmentAPI.finalize(assessmentId, options);
      setAssessment(prev => prev ? { ...prev, ...updated } : null);
      await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    } finally {
      setFinalizing(false);
    }
  };

  const reopenAssessment = async (): Promise<void> => {
    if (!assessmentId) return;
    setReopening(true);
    try {
      const updated = await assessmentAPI.reopen(assessmentId);
      setAssessment(prev => prev ? { ...prev, ...updated } : null);
      await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    } finally {
      setReopening(false);
    }
  };

  const deleteAssessment = async (): Promise<void> => {
    if (!assessmentId) return;
    setDeleting(true);
    try {
      await assessmentAPI.delete(assessmentId);
      await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    } finally {
      setDeleting(false);
    }
  };

  return {
    assessment, loading, error,
    finalizing, reopening, deleting,
    refetch: fetchAssessment,
    applyScoreRevision,
    activateAssessment,
    finalizeAssessment,
    reopenAssessment,
    deleteAssessment,
  };
};

// ── useAssessmentScores ───────────────────────────────────────────────────

export const useAssessmentScores = (params?: {
  scope?: OperationalScope;
  term?: number;
  assessment?: number;
  student?: number;
  assessment__term?: number;
  status?: AssessmentScoreStatus;
  search?: string;
  page?: number;
  page_size?: number;
  enabled?: boolean;
}) => {
  const queryClient = useQueryClient();
  const [scores, setScores] = useState<AssessmentScore[]>([]);
  const [loading, setLoading] = useState(params?.enabled !== false);
  const [error, setError] = useState<string | null>(null);
  const [totalItems, setTotalItems] = useState(0);
  const enabled = params?.enabled ?? true;
  const scoreFilters = useMemo(
    () => withOperationalScope({
      scope: params?.scope,
      term: params?.term,
      assessment: params?.assessment,
      student: params?.student,
      assessment__term: params?.assessment__term,
      status: params?.status,
      search: params?.search,
      page: params?.page,
      page_size: params?.page_size,
    }, ['assessment__term']),
    [
      params?.scope,
      params?.term,
      params?.assessment,
      params?.student,
      params?.assessment__term,
      params?.status,
      params?.search,
      params?.page,
      params?.page_size,
    ]
  );

  const fetchScores = useCallback(async () => {
    if (!enabled) {
      setScores([]);
      setTotalItems(0);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await assessmentScoreAPI.getAll(scoreFilters);
      setScores(unwrapList(data));
      setTotalItems(unwrapCount(data));
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch scores'));
      setScores([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }, [enabled, scoreFilters]);

  useEffect(() => {
    void fetchScores();
  }, [fetchScores]);

  const updateScore = async (id: number, data: AssessmentScoreDraft): Promise<AssessmentScore> => {
    const updated = await assessmentScoreAPI.update(id, data);
    setScores(prev => prev.map(s => s.id === id ? updated : s));
    await queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    return updated;
  };

  const bulkEntry = async (data: BulkScoreData): Promise<BulkScoreResponse> => {
    const result = await assessmentScoreAPI.bulkEntry(data);
    if (result.mutation?.response_is_current !== false) {
      const updatedById = new Map(result.scores.map(score => [score.id, score]));
      setScores(previous => previous.map(score => updatedById.get(score.id) ?? score));
    }
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all }).catch(() => {
      console.warn('Scores were saved, but dependent dashboard data could not be refreshed.');
    });
    return result;
  };

  return {
    scores, loading, error, totalItems,
    refetch: fetchScores,
    updateScore, bulkEntry,
  };
};

export const useAssessmentReviewSummary = (params?: {
  term?: number;
  enabled?: boolean;
}) => {
  const [summary, setSummary] = useState<AssessmentReviewSummary | null>(null);
  const [loading, setLoading] = useState(params?.enabled !== false);
  const [error, setError] = useState<string | null>(null);
  const enabled = params?.enabled ?? true;

  const fetchSummary = useCallback(async () => {
    if (!enabled) {
      setSummary(null);
      setError(null);
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await assessmentAPI.getReviewSummary(params?.term);
      setSummary(data);
      return data;
    } catch (err) {
      setSummary(null);
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch assessment review summary'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [enabled, params?.term]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  return {
    summary,
    loading,
    error,
    refetch: fetchSummary,
  };
};

// ── useRubricScales ───────────────────────────────────────────────────────

export const useRubricScales = (
  curriculumId?: number,
  options?: { enabled?: boolean },
) => {
  const enabled = options?.enabled ?? true;
  const [rubricScales, setRubricScales] = useState<RubricScale[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const fetchRubricScales = useCallback(async () => {
    if (!enabled) {
      setRubricScales([]);
      setError(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = curriculumId
        ? await rubricScaleAPI.getByCurriculum(curriculumId)
        : await rubricScaleAPI.getAll();
      setRubricScales(data);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch rubric scales'));
    } finally {
      setLoading(false);
    }
  }, [curriculumId, enabled]);

  useEffect(() => { void fetchRubricScales(); }, [fetchRubricScales]);

  const createRubricScale = async (data: Partial<RubricScale>): Promise<RubricScale> => {
    const created = await rubricScaleAPI.create(data);
    setRubricScales(prev => [...prev, created]);
    return created;
  };

  const updateRubricScale = async (id: number, data: Partial<RubricScale>): Promise<RubricScale> => {
    const updated = await rubricScaleAPI.update(id, data);
    setRubricScales(prev => prev.map(r => r.id === id ? updated : r));
    return updated;
  };

  const deleteRubricScale = async (id: number): Promise<void> => {
    await rubricScaleAPI.delete(id);
    setRubricScales(prev => prev.filter(r => r.id !== id));
  };

  return {
    rubricScales, loading, error,
    refetch: fetchRubricScales,
    createRubricScale, updateRubricScale, deleteRubricScale,
  };
};

// ── useRubricScaleDetail ──────────────────────────────────────────────────

export const useRubricScaleDetail = (scaleId: number | null) => {
  const [scale, setScale] = useState<RubricScaleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchScale = useCallback(async () => {
    if (!scaleId) { setLoading(false); return; }
    try {
      setLoading(true);
      const data = await rubricScaleAPI.getById(scaleId);
      setScale(data);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch rubric scale'));
    } finally {
      setLoading(false);
    }
  }, [scaleId]);

  useEffect(() => { void fetchScale(); }, [fetchScale]);

  return { scale, loading, error, refetch: fetchScale };
};

// ── useStudentScores ──────────────────────────────────────────────────────

export const useStudentScores = (
  studentId: number | null,
  termId?: number,
  cohortId?: number,
) => {
  const [data, setData] = useState<StudentScoresResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStudentScores = useCallback(async () => {
    if (!studentId) { setLoading(false); return; }
    try {
      setLoading(true);
      const result = await assessmentScoreAPI.getStudentScores(studentId, termId, cohortId);
      setData(result);
      setError(null);
    } catch (err) {
      setError(resolveErrorMessage(err as ApiError, 'Failed to fetch student scores'));
    } finally {
      setLoading(false);
    }
  }, [cohortId, studentId, termId]);

  useEffect(() => { void fetchStudentScores(); }, [fetchStudentScores]);

  return { data, loading, error, refetch: fetchStudentScores };
};


// ── useCreateAssessmentForm ───────────────────────────────────────────────

interface AssessmentFormState {
  cohort_subject: number;
  term: number | null;
  name: string;
  assessment_type: string;
  governance: AssessmentGovernance;
  report_component_key: string | null;
  evaluation_type: string;
  total_marks: number | null;
  rubric_scale: number | null;
  assessment_date: string;
  description: string;
  objective_source: AssessmentObjectiveSource | null;
  objective_provider: string | null;
  objective_reference_id: string | null;
  teacher_defined_objective: string;
  participation_mode: AssessmentParticipationMode;
}

interface FormErrors {
  cohort?: string;
  cohort_subject?: string;
  term?: string;
  name?: string;
  total_marks?: string;
  rubric_scale?: string;
  objective?: string;
  assessment_type?: string;
  assessment_date?: string;
}

export const useCreateAssessmentForm = (options?: {
  allowedCohortSubjectIds?: number[];
  enforceAssignedSubject?: boolean;
  onSubmitError?: (message: string) => void;
}) => {
  const [selectedCohortId, setSelectedCohortId] = useState<number>(0);
  const allowedCohortSubjectIds = options?.allowedCohortSubjectIds ?? [];
  const enforceAssignedSubject = options?.enforceAssignedSubject ?? false;
  const [form, setForm] = useState<AssessmentFormState>({
    cohort_subject: 0,
    term: null,
    name: '',
    governance: AssessmentGovernance.POLICY_GOVERNED,
    assessment_type: 'CAT',
    report_component_key: null,
    evaluation_type: 'NUMERIC',
    total_marks: 100,
    rubric_scale: null,
    assessment_date: new Date().toISOString().split('T')[0],
    description: '',
    objective_source: null,
    objective_provider: null,
    objective_reference_id: null,
    teacher_defined_objective: '',
    participation_mode: getDefaultAssessmentParticipationMode(),
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const setField = useCallback(<K extends keyof AssessmentFormState>(
    field: K,
    value: AssessmentFormState[K]
  ) => {
    setForm(prev => {
      const updated = { ...prev, [field]: value };
      if (field === 'governance') {
        updated.report_component_key = null;
        updated.objective_source = null;
        updated.objective_provider = null;
        updated.objective_reference_id = null;
        updated.teacher_defined_objective = '';
        if (value === AssessmentGovernance.FORMATIVE) {
          updated.assessment_type = 'TEST';
          updated.evaluation_type = 'NUMERIC';
          updated.total_marks = 10;
          updated.rubric_scale = null;
        } else {
          updated.assessment_type = 'CAT';
          updated.total_marks = 100;
        }
      }
      if (field === 'cohort_subject') {
        updated.report_component_key = null;
        updated.objective_source = null;
        updated.objective_provider = null;
        updated.objective_reference_id = null;
        updated.teacher_defined_objective = '';
      }
      if (field === 'evaluation_type') {
        if (value === 'NUMERIC') { updated.rubric_scale = null; updated.total_marks = 100; }
        if (value === 'RUBRIC') { updated.total_marks = null; }
      }
      return updated;
    });
    setErrors(prev => {
      if (!(field in prev)) return prev;
      const e = { ...prev };
      delete e[field as keyof FormErrors];
      return e;
    });
  }, []);

  const selectCohort = useCallback((cohortId: number) => {
    setSelectedCohortId(cohortId);
    setForm(prev => ({
      ...prev,
      cohort_subject: 0,
      report_component_key: null,
      objective_source: null,
      objective_provider: null,
      objective_reference_id: null,
      teacher_defined_objective: '',
    }));
    setErrors(prev => { const e = { ...prev }; delete e.cohort; return e; });
  }, []);

  const validate = (): boolean => {
    const e: FormErrors = {};
    if (!selectedCohortId) e.cohort = 'Cohort is required';
    if (!form.cohort_subject) e.cohort_subject = 'Subject is required';
    if (
      enforceAssignedSubject
      && form.cohort_subject
      && !allowedCohortSubjectIds.includes(form.cohort_subject)
    ) {
      e.cohort_subject = 'You are not assigned to this cohort subject';
    }
    if (!form.name.trim()) e.name = 'Assessment name is required';
    if (form.governance === AssessmentGovernance.FORMATIVE) {
      const hasCurriculumObjective = Boolean(form.objective_provider && form.objective_reference_id);
      const hasTeacherObjective = Boolean(form.teacher_defined_objective.trim());
      if (hasCurriculumObjective === hasTeacherObjective) {
        e.objective = 'Select a learning objective or enter one';
      }
    }
    if (form.evaluation_type === 'NUMERIC' && !form.total_marks)
      e.total_marks = 'Total marks required for numeric assessments';
    if (form.evaluation_type === 'RUBRIC' && !form.rubric_scale)
      e.rubric_scale = 'Rubric scale required for rubric assessments';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const applyServerFieldErrors = (fieldErrors: Record<string, string[]> | undefined) => {
    if (!fieldErrors) return false;
    const nextErrors: FormErrors = {};
    const first = (field: string) => fieldErrors[field]?.[0];
    nextErrors.cohort_subject = first('cohort_subject') ?? first('subject');
    nextErrors.term = first('term');
    nextErrors.name = first('name');
    nextErrors.total_marks = first('total_marks');
    nextErrors.rubric_scale = first('rubric_scale');
    nextErrors.assessment_type = first('assessment_type') ?? first('report_component_key');
    nextErrors.assessment_date = first('assessment_date');
    nextErrors.objective = first('objective')
      ?? first('objective_reference_id')
      ?? first('objective_provider')
      ?? first('teacher_defined_objective');
    const compact = Object.fromEntries(
      Object.entries(nextErrors).filter(([, value]) => Boolean(value))
    ) as FormErrors;
    setErrors(compact);
    return Object.keys(compact).length > 0;
  };

  const submit = async (): Promise<Assessment | null> => {
    if (!validate()) return null;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await assessmentAPI.create(form);
      return result;
    } catch (err) {
      const resolved = resolveAppError(err, {
        domain: 'assessments',
        action: 'create',
        entityLabel: 'assessment',
      });
      applyServerFieldErrors(resolved.fieldErrors);
      const message = resolved.message || resolveErrorMessage(err as ApiError, 'Failed to create assessment');
      setSaveError(message);
      options?.onSubmitError?.(message);
      return null;
    } finally {
      setSaving(false);
    }
  };

  return {
    form, errors, saving, saveError, selectedCohortId,
    setField, selectCohort, submit,
    dismissError: () => setSaveError(null),
  };
};
