'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { AppErrorBanner } from '@/app/components/ui/errors';
import { cbcReportingAPI } from '@/app/core/api/reporting';
import { resolveReportError, type AppError } from '@/app/core/errors';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { useAuth } from '@/app/context/AuthContext';
import type { ApiError } from '@/app/core/types/errors';

type Versions = {
  source_computed_at: string | null;
  assessment_computed_at: string | null;
  current_snapshot_id: number | null;
};

type PublicationCommand = {
  operation_id: string;
  expected_revision: string;
  expected_versions: Versions;
};

export function CbcPublicationPanel({ resultId }: { resultId: number }) {
  const { activeOrg, workspaceGeneration } = useAuth();
  const authorityRef = useRef({ organizationId: activeOrg?.id, workspaceGeneration, resultId });
  authorityRef.current = { organizationId: activeOrg?.id, workspaceGeneration, resultId };
  const [versions, setVersions] = useState<Versions | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const command = useProtectedCommand<PublicationCommand, { snapshot_id: number }>({
    domain: 'cbc-result-publication', recordId: resultId,
    execute: content => cbcReportingAPI.publishSubjectResult(resultId, {
      operation_id: content.operation_id,
      expected_versions: content.expected_versions,
    }),
  });

  const review = useCallback(async () => {
    const authority = authorityRef.current;
    const isCurrent = () => authorityRef.current.organizationId === authority.organizationId
      && authorityRef.current.workspaceGeneration === authority.workspaceGeneration
      && authorityRef.current.resultId === authority.resultId;
    setBusy(true);
    setError(null);
    try {
      const current = await cbcReportingAPI.getPublicationReview(resultId);
      if (!isCurrent()) return;
      setVersions(current.versions);
      setCanPublish(true);
    } catch (caught) {
      if (!isCurrent()) return;
      setCanPublish(false);
      setError(resolveReportError(caught, {
        action: 'load', entityLabel: 'result publication', role: 'ADMIN',
      }));
    } finally {
      if (isCurrent()) setBusy(false);
    }
  }, [resultId]);

  useEffect(() => {
    setCanPublish(false);
    setVersions(null);
    setError(null);
    if (!activeOrg?.id) return;
    let current = true;
    void cbcReportingAPI.getPublicationReview(resultId).then(response => {
      if (!current || authorityRef.current.organizationId !== activeOrg.id
        || authorityRef.current.workspaceGeneration !== workspaceGeneration
        || authorityRef.current.resultId !== resultId) return;
      setVersions(response.versions);
      setCanPublish(true);
    }).catch(caught => {
      if (!current) return;
      setCanPublish(false);
      if ((caught as ApiError)?.response?.status !== 403) {
        setError(resolveReportError(caught, {
          action: 'load', entityLabel: 'result publication', role: 'ADMIN',
        }));
      }
    });
    return () => { current = false; };
  }, [resultId, activeOrg?.id, workspaceGeneration]);

  const publish = async () => {
    if (!versions || command.hasPendingOperation) return;
    setBusy(true);
    setError(null);
    try {
      await command.submit(operation_id => ({
        operation_id, expected_revision: JSON.stringify(versions),
        expected_versions: versions,
      }));
      await review();
    } catch (caught) {
      setError(resolveReportError(caught, {
        action: 'update', entityLabel: 'result publication', role: 'ADMIN',
      }));
    } finally {
      setBusy(false);
    }
  };

  const recover = async () => {
    setBusy(true);
    setError(null);
    try {
      await command.resolvePendingOperation();
      await review();
    } catch (caught) {
      setError(resolveReportError(caught, {
        action: 'update', entityLabel: 'result publication', role: 'ADMIN',
      }));
    } finally {
      setBusy(false);
    }
  };

  if (!canPublish && !error) return null;

  if (!canPublish) return (
    <section className="rounded-lg border theme-border p-4" aria-label="Official result publication">
      <AppErrorBanner error={error!} onDismiss={() => setError(null)} />
      <Button type="button" variant="secondary" onClick={() => void review()} disabled={busy}>
        Retry publication review
      </Button>
    </section>
  );

  return (
    <section className="rounded-lg border theme-border p-4" aria-label="Official result publication">
      <h4 className="font-semibold theme-text">Official result publication</h4>
      <p className="mt-1 text-sm theme-muted">
        Review the computed result and current publication before creating an official snapshot.
      </p>
      {error ? <AppErrorBanner error={error} onDismiss={() => setError(null)} /> : null}
      {versions ? (
        <p className="mt-2 text-sm theme-text">
          {versions.current_snapshot_id
            ? `Current official snapshot #${versions.current_snapshot_id}`
            : 'No official snapshot yet.'}
          {' '}Computed {versions.source_computed_at ?? 'date unavailable'}.
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {command.hasPendingOperation ? (
          <Button type="button" onClick={() => void recover()} disabled={busy}>
            {busy ? 'Recovering...' : 'Recover accepted publication'}
          </Button>
        ) : (
          <>
            <Button type="button" variant="secondary" onClick={() => void review()} disabled={busy}>
              {busy ? 'Checking...' : 'Review publication'}
            </Button>
            {versions ? (
              <Button type="button" onClick={() => void publish()} disabled={busy}>
                {busy ? 'Publishing...' : 'Publish reviewed result'}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
