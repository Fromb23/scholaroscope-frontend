'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import { projectsAPI, unwrapProjectList } from '@/app/core/api/projects';
import { projectKeys } from '@/app/core/lib/queryKeys';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import type { ProjectClassObservation, ProjectFilters, ProjectTaskEvaluation, RegisterOfficialProjectPayload } from '@/app/core/types/projects';

type ProjectProtectedCommand = {
  command: string;
  operation_id: string;
  expected_revision?: number;
  expected_revisions?: Record<string, number>;
  [key: string]: unknown;
};

function compact(value: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== '' && item != null),
  );
}

export function useProjectDeployments(filters: ProjectFilters = {}) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const normalized = compact(filters as Record<string, unknown>);
  return useQuery({
    queryKey: [...projectKeys.deployments(activeOrg?.id ?? null, normalized), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.listDeployments(normalized)),
    enabled: Boolean(activeOrg),
    staleTime: 30_000,
  });
}

export function useProjectWorkspaces(filters: Record<string, unknown> = {}) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const normalized = compact(filters);
  return useQuery({
    queryKey: [...projectKeys.workspaces(activeOrg?.id ?? null, normalized), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.listWorkspaces(normalized)),
    enabled: Boolean(activeOrg),
    staleTime: 30_000,
  });
}

export function useProjectWorkspace(definitionVersion: number | null) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: [...projectKeys.workspace(activeOrg?.id ?? null, definitionVersion), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: () => projectsAPI.getWorkspace(definitionVersion as number),
    enabled: Boolean(activeOrg && definitionVersion),
  });
}

export function useProjectDeployment(id: number | null) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: [...projectKeys.detail(activeOrg?.id ?? null, id), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: () => projectsAPI.getDeployment(id as number),
    enabled: Boolean(activeOrg && id),
  });
}

export function useProjectGroup(deploymentId: number | null, groupId: number | null) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: [...projectKeys.related(activeOrg?.id ?? null, deploymentId, `group-${groupId}`), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => {
      const group = await projectsAPI.getGroup(groupId as number);
      if (group.deployment !== deploymentId) throw new Error('Project group scope mismatch');
      return group;
    },
    enabled: Boolean(activeOrg && deploymentId && groupId),
  });
}

type ProjectRelatedResource =
  | 'participants'
  | 'groups'
  | 'historicalGroups'
  | 'evidence'
  | 'evidenceTypes'
  | 'evaluations'
  | 'results'
  | 'checklist'
  | 'observations';

export function useProjectRelated(
  id: number | null,
  requested: ReadonlySet<ProjectRelatedResource>,
) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const organizationId = activeOrg?.id ?? null;
  const enabled = Boolean(organizationId && id);
  const participants = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'participants'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: () => projectsAPI.participants(id as number),
    enabled: enabled && requested.has('participants'),
  });
  const groups = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'groups'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.groups(id as number)),
    enabled: enabled && requested.has('groups'),
  });
  const historicalGroups = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'historical-groups'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => {
      const rows = unwrapProjectList(await projectsAPI.historicalGroups(id as number));
      return rows.filter((group) => group.lifecycle_state === 'HISTORICAL');
    },
    enabled: enabled && requested.has('historicalGroups'),
  });
  const evidence = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'evidence'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.evidence(id as number)),
    enabled: enabled && requested.has('evidence'),
  });
  const evidenceTypes = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'evidence-type-contract'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: projectsAPI.evidenceTypeContract,
    enabled: enabled && requested.has('evidenceTypes'),
    staleTime: 5 * 60_000,
  });
  const evaluations = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'evaluations'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.evaluations(id as number)),
    enabled: enabled && requested.has('evaluations'),
  });
  const results = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'results'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: () => projectsAPI.results(id as number),
    enabled: enabled && requested.has('results'),
  });
  const checklist = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'checklist'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: () => projectsAPI.checklist(id as number),
    enabled: enabled && requested.has('checklist'),
  });
  const observations = useQuery({
    queryKey: [...projectKeys.related(organizationId, id, 'class-observations'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.classObservations(id as number)),
    enabled: enabled && requested.has('observations'),
  });
  return {
    participants,
    groups,
    historicalGroups,
    evidence,
    evidenceTypes,
    evaluations,
    results,
    checklist,
    observations,
  };
}

export function useProjectAction(deploymentId: number) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      action,
      payload,
    }: {
      action: 'publish' | 'start' | 'complete' | 'finalize' | 'cancel';
      payload?: Record<string, unknown>;
    }) => projectsAPI.deploymentAction(deploymentId, action, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(
        projectKeys.detail(activeOrg?.id ?? null, deploymentId),
        data,
      );
      await queryClient.invalidateQueries({
        predicate: (query) => {
          const key = query.queryKey;
          return key[0] === 'projects' && key[1] === (activeOrg?.id ?? null) &&
            key[2] === 'deployment' && key[3] === deploymentId && key.length > 4;
        },
      });
    },
    onError: async () => {
      // A lifecycle conflict can mean another actor changed the authoritative row.
      await queryClient.invalidateQueries({
        queryKey: [...projectKeys.detail(activeOrg?.id ?? null, deploymentId), user?.id, activeOperatingContext, workspaceGeneration],
        exact: true,
      });
    },
  });
}

export function useProjectCatchUpReview(deploymentId: number, participantId: number | null) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = projectKeys.related(
    activeOrg?.id ?? null,
    deploymentId,
    `catch-up-${participantId}`,
  );
  const review = useQuery({
    queryKey,
    queryFn: () => projectsAPI.catchUpReview(deploymentId, participantId as number),
    enabled: Boolean(activeOrg && deploymentId && participantId),
  });
  const save = useMutation({
    mutationFn: (payload: Parameters<typeof projectsAPI.saveCatchUpReview>[2]) =>
      projectsAPI.saveCatchUpReview(deploymentId, participantId as number, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(queryKey, data);
      await queryClient.invalidateQueries({
        queryKey: [...projectKeys.related(activeOrg?.id ?? null, deploymentId, 'participants'), user?.id, activeOperatingContext, workspaceGeneration],
      });
    },
  });
  return { review, save };
}

export function useProjectCatalogue(filters: Record<string, unknown> = {}) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const normalized = compact(filters);
  return useQuery({
    queryKey: [...projectKeys.catalogue(activeOrg?.id ?? null, normalized), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.catalogue(normalized)),
    enabled: Boolean(activeOrg),
  });
}

export function useRegisterOfficialProject(definitionVersion: number | null) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: RegisterOfficialProjectPayload;
      idempotencyKey: string;
    }) => projectsAPI.registerOfficialProject(definitionVersion as number, payload, idempotencyKey),
    onSuccess: (response) => {
      response.deployments.forEach((deployment) => {
        queryClient.setQueryData(
          [...projectKeys.detail(activeOrg?.id ?? null, deployment.id), user?.id, activeOperatingContext, workspaceGeneration],
          deployment,
        );
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

export function useProjectImports() {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: [...projectKeys.imports(activeOrg?.id ?? null), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: async () => unwrapProjectList(await projectsAPI.imports()),
    enabled: Boolean(activeOrg),
  });
}

export function useProjectMutationInvalidation() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: projectKeys.all });
}

export function useProjectResourceMutations(deploymentId: number) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = useProjectMutationInvalidation();
  const options = { onSettled: () => invalidate() };
  const protectedEvaluation = useProtectedCommand<ProjectProtectedCommand, unknown>({
    domain: 'project-evaluation',
    recordId: deploymentId,
    enabled: deploymentId > 0,
    validateContent: (content) => content.deployment === deploymentId,
    execute: async (content) => {
      const { command, evaluation, reason, ...payload } = content;
      if (command === 'create') return projectsAPI.createEvaluation(payload as ProjectProtectedCommand & { expected_revision: number });
      if (command === 'save') return projectsAPI.saveEvaluationDraft(Number(evaluation), payload as ProjectProtectedCommand & {
        scores: Array<{ criterion: number; awarded_marks: string; feedback?: string }>;
        evidence_ids: number[]; expected_revision: number; expected_context: Record<string, unknown>;
      });
      if (command === 'group-save') return projectsAPI.applyGroupEvaluationDraft(payload as ProjectProtectedCommand & {
        expected_revisions: Record<string, number>;
        expected_group_set_revision: number;
      });
      if (command === 'amend') return projectsAPI.amendEvaluation(Number(evaluation), String(reason ?? ''), content.operation_id, Number(content.expected_revision), content.expected_context as Record<string, unknown>);
      if (command === 'finalize') return projectsAPI.finalizeEvaluation(Number(evaluation), content.operation_id, Number(content.expected_revision), content.expected_context as Record<string, unknown>);
      throw new Error('Unsupported protected project evaluation command.');
    },
  });
  const protectedObservation = useProtectedCommand<ProjectProtectedCommand, ProjectClassObservation>({
    domain: 'project-observation',
    recordId: deploymentId,
    enabled: deploymentId > 0,
    validateContent: (content) => content.deployment === deploymentId,
    execute: async (content) => {
      const { command, observation, reason, ...payload } = content;
      if (command === 'create') return projectsAPI.createClassObservation(payload as ProjectProtectedCommand & {
        deployment: number; comment: string; observed_at: string; expected_revision: number;
      });
      if (command === 'update') return projectsAPI.updateClassObservation(Number(observation), payload as ProjectProtectedCommand & {
        comment: string; observed_at: string; expected_revision: number;
      });
      if (command === 'discard') return projectsAPI.discardClassObservation(Number(observation), String(reason ?? ''), content.operation_id, Number(content.expected_revision));
      if (command === 'finalize') return projectsAPI.finalizeClassObservation(Number(observation), content.operation_id, Number(content.expected_revision));
      throw new Error('Unsupported protected project observation command.');
    },
  });
  return {
    hasPendingEvaluation: protectedEvaluation.hasPendingOperation,
    resolvePendingEvaluation: protectedEvaluation.resolvePendingOperation,
    hasPendingObservation: protectedObservation.hasPendingOperation,
    resolvePendingObservation: protectedObservation.resolvePendingOperation,
    activateTask: useMutation({
      mutationFn: (taskId: number) => projectsAPI.activateTask(deploymentId, taskId),
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: [...projectKeys.detail(activeOrg?.id ?? null, deploymentId), user?.id, activeOperatingContext, workspaceGeneration],
          refetchType: 'active',
        });
      },
    }),
    createGroup: useMutation({
      mutationFn: (name: string) => projectsAPI.createGroup(deploymentId, name),
      ...options,
    }),
    updateChecklist: useMutation({
      mutationFn: ({ item, completed }: { item: number; completed: boolean }) =>
        projectsAPI.updateChecklist(deploymentId, item, completed),
      ...options,
    }),
    recordEvidence: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        projectsAPI.recordEvidence({ deployment: deploymentId, ...payload }),
      ...options,
    }),
    recordEvidenceBatch: useMutation({
      mutationFn: ({ task, items }: { task: number; items: Array<Record<string, unknown>> }) =>
        projectsAPI.recordEvidenceBatch({ deployment: deploymentId, task, items }),
      ...options,
    }),
    authorizeLateEvidence: useMutation({
      mutationFn: ({ evidence, reason }: { evidence: number; reason: string }) =>
        projectsAPI.authorizeLateEvidence(evidence, reason),
      ...options,
    }),
    createEvaluation: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        protectedEvaluation.submit((operationId) => ({
          command: 'create', deployment: deploymentId, ...payload,
          operation_id: operationId, expected_revision: 0,
        })) as Promise<ProjectTaskEvaluation>,
      ...options,
    }),
    recordCriterionScore: useMutation({
      mutationFn: ({
        evaluation,
        criterion,
        awarded_marks,
        feedback,
        evidence_ids,
      }: {
        evaluation: number;
        criterion: number;
        awarded_marks: string;
        feedback?: string;
        evidence_ids?: number[];
      }) => projectsAPI.recordCriterionScore(evaluation, { criterion, awarded_marks, feedback, evidence_ids }),
      ...options,
    }),
    saveEvaluationDraft: useMutation({
      mutationFn: ({ evaluation, scores, teacher_feedback, evidence_ids, expected_revision, expected_context }: {
        evaluation: number;
        scores: Array<{ criterion: number; awarded_marks: string; feedback?: string }>;
        teacher_feedback?: string;
        evidence_ids: number[];
        expected_revision: number;
        expected_context: Record<string, unknown>;
      }) => protectedEvaluation.submit((operationId) => ({
        command: 'save', deployment: deploymentId, evaluation,
        scores, teacher_feedback, evidence_ids,
        operation_id: operationId, expected_revision, expected_context,
      })) as Promise<ProjectTaskEvaluation>,
      ...options,
    }),
    applyGroupEvaluationDraft: useMutation({
      mutationFn: (payload: Record<string, unknown>) =>
        protectedEvaluation.submit((operationId) => ({
          command: 'group-save', deployment: deploymentId, ...payload,
          operation_id: operationId,
          expected_revisions: (payload.expected_revisions as Record<string, number>) ?? {},
        })) as Promise<{ evaluations: ProjectTaskEvaluation[] }>,
      ...options,
    }),
    amendEvaluation: useMutation({
      mutationFn: ({ evaluation, reason, expected_revision, expected_context }: { evaluation: number; reason: string; expected_revision: number; expected_context: Record<string, unknown> }) =>
        protectedEvaluation.submit((operationId) => ({
          command: 'amend', deployment: deploymentId, evaluation, reason,
          operation_id: operationId, expected_revision, expected_context,
        })) as Promise<ProjectTaskEvaluation>,
      ...options,
    }),
    finalizeEvaluation: useMutation({
      mutationFn: ({ evaluation, expected_revision, expected_context }: { evaluation: number; expected_revision: number; expected_context: Record<string, unknown> }) =>
        protectedEvaluation.submit((operationId) => ({
          command: 'finalize', deployment: deploymentId, evaluation,
          operation_id: operationId, expected_revision, expected_context,
        })) as Promise<ProjectTaskEvaluation>,
      ...options,
    }),
    createClassObservation: useMutation({
      mutationFn: (payload: {
        task?: number; comment: string; observed_at: string;
        supersedes?: number; amendment_reason?: string;
      }) =>
        protectedObservation.submit((operationId) => ({
          command: 'create', deployment: deploymentId, ...payload,
          operation_id: operationId, expected_revision: 0,
        })),
      ...options,
    }),
    finalizeClassObservation: useMutation({
      mutationFn: ({ observation, expected_revision }: { observation: number; expected_revision: number }) =>
        protectedObservation.submit((operationId) => ({
          command: 'finalize', deployment: deploymentId, observation,
          operation_id: operationId, expected_revision,
        })),
      ...options,
    }),
    updateClassObservation: useMutation({
      mutationFn: ({ observation, ...payload }: {
        observation: number; task?: number | null; comment: string; observed_at: string; expected_revision: number;
      }) => protectedObservation.submit((operationId) => ({
        command: 'update', deployment: deploymentId, observation,
        ...payload, operation_id: operationId,
      })),
      ...options,
    }),
    discardClassObservation: useMutation({
      mutationFn: ({ observation, reason, expected_revision }: { observation: number; reason: string; expected_revision: number }) =>
        protectedObservation.submit((operationId) => ({
          command: 'discard', deployment: deploymentId, observation, reason,
          operation_id: operationId, expected_revision,
        })),
      ...options,
    }),
  };
}

export function useMissingProjectStreams(definitionVersion: number | null) {
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: [...projectKeys.related(activeOrg?.id ?? null, definitionVersion, 'missing-streams'), user?.id, activeOperatingContext, workspaceGeneration],
    queryFn: () => projectsAPI.missingStreams(definitionVersion as number),
    enabled: Boolean(activeOrg && definitionVersion),
  });
}

export function useProjectWorkspaceMutations(definitionVersion: number) {
  const invalidate = useProjectMutationInvalidation();
  return {
    addMissingStreams: useMutation({
      mutationFn: (targets: Array<{ cohort_subject: number; administering_instructor?: number }>) =>
        projectsAPI.addMissingStreams(definitionVersion, targets, crypto.randomUUID()),
      onSettled: () => invalidate(),
    }),
    reopenLateEvidence: useMutation({
      mutationFn: (payload: { deployments: number[]; closes_at: string; reason: string }) =>
        projectsAPI.reopenLateEvidence(definitionVersion, payload),
      onSettled: () => invalidate(),
    }),
  };
}
