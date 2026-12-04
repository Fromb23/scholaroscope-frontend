'use client';

import { useState } from 'react';

import { Button } from '@/app/components/ui/Button';
import { Card } from '@/app/components/ui/Card';
import { Select } from '@/app/components/ui/Select';
import { useAuth } from '@/app/context/AuthContext';
import { resolveErrorMessage } from '@/app/core/types/errors';
import { hasPermission } from '@/app/utils/permissions';
import type { FollowUpSourceType } from '../../api/evidenceFollowUps';
import { useEvidenceFollowUps, useFollowUpSources } from '../../hooks/useEvidenceFollowUps';
import type { EvidenceRecord } from '../../types/cbc';

type Props = {
  cohortSubjectId: number;
  outcomeId: number;
  evidenceByStudent: Map<number, EvidenceRecord[]>;
  refreshEvidence: () => Promise<boolean>;
};

const EMPTY_SELECTION = {
  followUpId: '',
  evidenceId: '',
  sourceType: 'ASSIGNMENT' as FollowUpSourceType,
  sourceId: '',
};

export function EvidenceFollowUps(props: Props) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  return <ScopedFollowUps
    key={`${user?.id}:${activeOrg?.id}:${workspaceGeneration}:${props.cohortSubjectId}:${props.outcomeId}`}
    {...props}
  />;
}

function ScopedFollowUps({ cohortSubjectId, outcomeId, evidenceByStudent, refreshEvidence }: Props) {
  const { capabilities } = useAuth();
  const canManage = hasPermission(capabilities, 'assessments.manage');
  const { list, rows, save, needsReview, hasPendingOperation, pendingOperation } =
    useEvidenceFollowUps(cohortSubjectId, outcomeId);
  const [selection, setSelection] = useState<typeof EMPTY_SELECTION | null>(null);
  const { followUpId, evidenceId, sourceType, sourceId } = selection ?? EMPTY_SELECTION;
  const editSelection = (patch: Partial<typeof EMPTY_SELECTION>) => {
    setSelection(current => ({ ...(current ?? EMPTY_SELECTION), ...patch }));
  };
  const resolvePending = () => {
    if (!pendingOperation) return;
    setSelection(current => current ?? ({
      ...EMPTY_SELECTION,
      followUpId: String(pendingOperation.followUpId),
      ...(pendingOperation.kind === 'confirm'
        ? { evidenceId: String(pendingOperation.evidenceId) }
        : { sourceType: pendingOperation.source_type, sourceId: String(pendingOperation.source_id) }),
    }));
    save.mutate(null);
  };
  const row = rows.find(item => String(item.id) === followUpId);
  const sources = useFollowUpSources(cohortSubjectId, sourceType, canManage && row?.status === 'PENDING');
  const evidence = row ? evidenceByStudent.get(row.student_id) ?? [] : [];
  const closingEvidence = evidence.find(item => String(item.id) === evidenceId);
  const blocked = save.isPending || hasPendingOperation || needsReview || list.isFetching || list.isError;

  if (!canManage && !hasPendingOperation && !rows.some(item => item.resolution_recheck_required)) return null;

  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold theme-text">Skill follow-ups</h2>
      {hasPendingOperation && (
        <Button disabled={save.isPending} onClick={resolvePending}>Resolve pending save</Button>
      )}
      {save.error && <p role="alert">{resolveErrorMessage(save.error)}</p>}
      {needsReview && (
        <Button disabled={list.isFetching} onClick={() => {
          void Promise.all([list.refetch(), refreshEvidence()]).then(([result, evidenceRefreshed]) => {
            if (result.isSuccess && evidenceRefreshed) save.reset();
          });
        }}>Refresh follow-ups for review</Button>
      )}
      {list.error && (
        <div>
          <p role="alert">{resolveErrorMessage(list.error)}</p>
          <Button onClick={() => { void list.refetch(); }}>Retry loading follow-ups</Button>
        </div>
      )}
      {list.isPending ? <p>Loading follow-ups…</p> : rows.length === 0 ? <p>No follow-ups for this learning goal.</p> : (
        <Select
          label="Follow-up"
          value={followUpId}
          options={[
            { value: '', label: 'Select a follow-up' },
            ...rows.map(item => ({
              value: String(item.id),
              label: `${item.student_name} · ${item.specific_skill} · ${item.status.toLowerCase()}`,
            })),
          ]}
          onChange={event => editSelection({ followUpId: event.target.value, evidenceId: '', sourceId: '' })}
        />
      )}
      {row?.resolution_recheck_required && <p>Closing evidence was corrected and needs review.</p>}
      {row?.linked_follow_up_source.source_id && (
        <p>Linked {row.linked_follow_up_source.source_type.toLowerCase()} #{row.linked_follow_up_source.source_id}</p>
      )}
      {row && canManage && row.status === 'PENDING' && (
        <>
          <Select
            label="Closing evidence from this lesson"
            value={evidenceId}
            options={[
              { value: '', label: 'Select evidence' },
              ...evidence.map(item => ({
                value: String(item.id),
                label: `${item.observed_at} · ${item.narrative || item.rubric_level_label || item.evaluation_type_display} (#${item.id})`,
              })),
            ]}
            onChange={event => editSelection({ evidenceId: event.target.value })}
          />
          <Button
            disabled={blocked || !closingEvidence || !Number.isInteger(closingEvidence.revision)}
            onClick={() => {
              if (!closingEvidence) return;
              save.mutate({ row, intent: {
                kind: 'confirm', evidenceId: closingEvidence.id, evidenceRevision: closingEvidence.revision,
              } });
            }}
          >Confirm resolution</Button>
          <Select
            label="Source type"
            value={sourceType}
            options={[
              { value: 'ASSIGNMENT', label: 'Assignment' },
              { value: 'ASSESSMENT', label: 'Assessment' },
            ]}
            onChange={event => editSelection({ sourceType: event.target.value as FollowUpSourceType, sourceId: '' })}
          />
          {sources.error && <p role="alert">{resolveErrorMessage(sources.error)}</p>}
          <Select
            label="Source"
            value={sourceId}
            options={[{ value: '', label: 'Select work to link' }, ...(sources.data ?? [])]}
            onChange={event => editSelection({ sourceId: event.target.value })}
          />
          <Button
            disabled={blocked || !sources.data?.some(option => option.value === sourceId)}
            onClick={() => save.mutate({ row, intent: { kind: 'link', source_type: sourceType, source_id: Number(sourceId) } })}
          >Link source</Button>
        </>
      )}
    </Card>
  );
}
