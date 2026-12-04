import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/app/context/AuthContext';
import { assessmentAPI } from '@/app/core/api/assessments';
import { assignmentsAPI } from '@/app/core/api/assignments';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import type { ApiError } from '@/app/core/types/errors';
import { evidenceFollowUpAPI, type EvidenceFollowUp, type FollowUpSource } from '../api/evidenceFollowUps';

type FollowUpIntent =
  | { kind: 'confirm'; evidenceId: number; evidenceRevision: number }
  | ({ kind: 'link' } & FollowUpSource);

type FollowUpCommand = FollowUpIntent & {
  operation_id: string;
  expected_revision: number;
  followUpId: number;
};

export function useEvidenceFollowUps(cohortSubjectId: number, outcomeId: number) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  const scope = [user?.id, activeOrg?.id, workspaceGeneration, cohortSubjectId] as const;
  const list = useQuery({
    queryKey: ['cbc', 'evidence-follow-ups', ...scope],
    queryFn: () => evidenceFollowUpAPI.list(cohortSubjectId),
    enabled: Boolean(user?.id && activeOrg?.id && cohortSubjectId),
  });

  const command = useProtectedCommand<FollowUpCommand, void>({
    domain: 'cbc-follow-up',
    recordId: `class-subject:${cohortSubjectId}:outcome:${outcomeId}`,
    validateContent: (content) => Number.isInteger(content.followUpId)
      && (content.kind === 'confirm'
        ? Number.isInteger(content.evidenceId) && Number.isInteger(content.evidenceRevision)
        : content.kind === 'link'
          && ['ASSIGNMENT', 'ASSESSMENT'].includes(content.source_type)
          && Number.isInteger(content.source_id)),
    execute: async (content) => {
      const { followUpId, operation_id, expected_revision } = content;
      if (content.kind === 'confirm') {
        await evidenceFollowUpAPI.confirm({
          operation_id,
          pairs: [{
            follow_up_id: followUpId,
            evidence_record_id: content.evidenceId,
            expected_revision,
            expected_evidence_revision: content.evidenceRevision,
          }],
        });
      } else {
        await evidenceFollowUpAPI.link(followUpId, {
          operation_id, expected_revision, source_type: content.source_type, source_id: content.source_id,
        });
      }
    },
  });

  const save = useMutation({
    mutationFn: (input: { row: EvidenceFollowUp; intent: FollowUpIntent } | null) => {
      if (!input || command.hasPendingOperation) return command.resolvePendingOperation();
      return command.submit((operation_id) => ({
        ...input.intent,
        operation_id,
        expected_revision: input.row.revision,
        followUpId: input.row.id,
      }));
    },
    onSuccess: async () => { await list.refetch(); },
  });

  return {
    list,
    rows: list.data?.filter(row => row.learning_outcome_id === outcomeId) ?? [],
    save,
    needsReview: (save.error as ApiError | null)?.response?.status === 409,
    hasPendingOperation: command.hasPendingOperation,
    pendingOperation: command.pendingOperation,
  };
}

export function useFollowUpSources(cohortSubjectId: number, sourceType: FollowUpSource['source_type'], enabled: boolean) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  return useQuery({
    queryKey: ['cbc', 'follow-up-sources', user?.id, activeOrg?.id, workspaceGeneration, cohortSubjectId, sourceType],
    enabled: Boolean(user?.id && activeOrg?.id && enabled),
    queryFn: async () => {
      const params = { cohort_subject: cohortSubjectId };
      const result = sourceType === 'ASSIGNMENT'
        ? await assignmentsAPI.list(params)
        : await assessmentAPI.getAll(params);
      return (Array.isArray(result) ? result : result.results).map((item) => ({
        value: String(item.id), label: 'title' in item ? item.title : item.name,
      }));
    },
  });
}
