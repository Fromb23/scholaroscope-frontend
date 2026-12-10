'use client';

import Link from 'next/link';
import { formatCatalogLevel } from '../subjects/subjectCatalogUtils';
import { useEffect, useRef, useState } from 'react';

import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import { hasPermission } from '@/app/utils/permissions';
import { rolloverContextMatches, rolloverRegistrationUrl } from '@/app/core/lib/rolloverNavigation';
import { Button } from '@/app/components/ui/Button';
import { AppErrorBanner } from '@/app/components/ui/errors';
import { resolveAcademicSetupError, type AppError } from '@/app/core/errors';
import { useAcademicYearTransition } from '@/app/core/hooks/useAcademic';
import type { AcademicYear, PendingSubjectSetupPreview } from '@/app/core/types/academic';

export function PendingSubjectSetupPanel({ destinationYear }: { destinationYear: AcademicYear }) {
  const { activeOrg, user, capabilities } = useAuth();
  const params = useSearchParams();
  const restoredId = rolloverContextMatches(params, activeOrg?.id, user?.id) ? Number(params.get('pendingSetup')) : 0;
  const cancellationInFlight = useRef(false);
  const reasonRef = useRef<HTMLInputElement>(null);
  const triggerRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [reasonError, setReasonError] = useState(false);
  const canCancel = hasPermission(capabilities, 'academic.years.manage') && hasPermission(capabilities, 'academic.cohorts.manage_setup') && hasPermission(capabilities, 'learners.manage_placement');
  const canRegister = Boolean(capabilities.can_manage_subjects) || hasPermission(capabilities, 'academic.subjects.manage');
  const transition = useAcademicYearTransition(destinationYear.id, {
    includePendingSubjectSetups: true,
  });
  const [completionPreview, setCompletionPreview] = useState<PendingSubjectSetupPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [cancelItemId, setCancelItemId] = useState<number | null>(null);
  const cancelReason = cancelItemId ? reasons[cancelItemId] ?? '' : '';
  const setCancelReason = (value: string) => { if (cancelItemId) setReasons(current => ({ ...current, [cancelItemId]: value })); };
  useEffect(() => {
    if (cancelItemId) { reasonRef.current?.scrollIntoView({ block: 'nearest' }); reasonRef.current?.focus(); }
  }, [cancelItemId]);
  useEffect(() => {
    if (!transition.pendingSubjectSetups || !restoredId) return;
    const card = document.getElementById(`pending-setup-${restoredId}`) as HTMLDetailsElement | null;
    if (card) { card.open = true; card.scrollIntoView({ block: 'nearest' }); card.querySelector('summary')?.focus(); }
  }, [restoredId, transition.pendingSubjectSetups]);
  const busy = transition.refreshingPendingSubjectSetups || transition.completingPendingSubjectSetups || transition.cancellingPendingSubjectSetup;

  const refresh = async () => {
    setError(null);
    setCompletionPreview(null);
    setConfirmed(false);
    try {
      await transition.reloadPendingSubjectSetups();
    } catch (caught) {
      setError(resolveAcademicSetupError(caught, { action: 'review', entityLabel: 'pending subject setup' }));
    }
  };

  const previewCompletion = async () => {
    const ids = (transition.pendingSubjectSetups?.items ?? [])
      .filter((item) => item.can_complete)
      .map((item) => item.id);
    if (!ids.length) return;
    setError(null);
    try {
      setCompletionPreview(await transition.previewPendingSubjectSetups(ids));
      setConfirmed(false);
    } catch (caught) {
      setError(resolveAcademicSetupError(caught, { action: 'review', entityLabel: 'pending subject setup' }));
    }
  };

  const complete = async () => {
    if (!completionPreview || !confirmed) return;
    setError(null);
    try {
      await transition.completePendingSubjectSetups(
        completionPreview.items.filter((item) => item.can_complete).map((item) => item.id),
        completionPreview.preview_digest,
      );
      setCompletionPreview(null);
      setConfirmed(false);
      await transition.reloadPendingSubjectSetups();
    } catch (caught) {
      setError(resolveAcademicSetupError(caught, { action: 'submit', entityLabel: 'pending subject setup' }));
    }
  };

  const cancel = async () => {
    if (!cancelItemId || busy || cancellationInFlight.current) return;
    if (!cancelReason.trim()) { setReasonError(true); reasonRef.current?.scrollIntoView({ block: 'nearest' }); reasonRef.current?.focus(); return; }
    setError(null);
    cancellationInFlight.current = true;
    try {
      await transition.cancelPendingSubjectSetup(cancelItemId, cancelReason.trim());
      setCancelItemId(null);
      setCancelReason('');
      await transition.reloadPendingSubjectSetups();
    } catch (caught) {
      setError(resolveAcademicSetupError(caught, { action: 'submit', entityLabel: 'pending subject cancellation' }));
    } finally { cancellationInFlight.current = false; }
  };

  return (
    <section className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
      {restoredId && transition.pendingSubjectSetups && !transition.pendingSubjectSetups.items.some(item => item.id === restoredId && item.state !== 'RESOLVED' && item.state !== 'CANCELLED') ? <p role="status">The originating setup is resolved or unavailable. Review the accessible transition summary below.</p> : null}
      {error ? <AppErrorBanner error={error} onDismiss={() => setError(null)} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-medium text-blue-950">Complete pending subject setup</h3>
          <p className="text-sm text-blue-900">
            Register destination-grade subjects through the existing curriculum workflow, then refresh availability here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/academic/subjects/catalogue?returnTo=${encodeURIComponent('/academic/years')}`}
            className="inline-flex items-center rounded-md border border-blue-300 bg-white px-3 py-2 text-sm font-medium text-blue-800"
          >
            Open curriculum registration
          </Link>
          <Button type="button" variant="secondary" onClick={() => void refresh()} disabled={busy}>
            {transition.refreshingPendingSubjectSetups ? 'Refreshing availability…' : 'Refresh availability'}
          </Button>
        </div>
      </div>
      {transition.loadingPendingSubjectSetups ? (
        <p className="mt-3 text-sm text-blue-900">Loading pending subject setup…</p>
      ) : transition.pendingSubjectSetups?.items.length ? (
        <div className="mt-3 space-y-2">
          {transition.pendingSubjectSetups.items.map((item) => (
            <details onToggle={(event) => { if (cancelItemId === item.id) event.currentTarget.open = true; }} id={`pending-setup-${item.id}`} key={item.id} className="rounded-md border border-blue-200 bg-white p-3">
              <summary tabIndex={0} className="cursor-pointer text-sm font-medium text-gray-900">
                {item.canonical_snapshot.subject_name ?? item.source_subject_name} · {item.destination_cohort_name} ·{' '}
                {item.availability.toLowerCase().replaceAll('_', ' ')}
              </summary>
              <div className="mt-2 grid gap-1 text-sm text-gray-700 sm:grid-cols-2">
                <span>Reviewed learners: {item.reviewed_learner_count}</span>
                <span>Reviewed source teachers: {item.reviewed_teacher_count}</span>
                <span>Effective date: {item.effective_date ?? 'not available'}</span>
                <span>
                  Completes now: {item.learner_outcomes?.eligible.length ?? 0} learner membership(s) ·{' '}
                  {item.teacher_outcomes?.eligible.length ?? 0} teacher assignment(s)
                </span>
              </div>
              {item.message ? <p className="mt-2 text-sm text-amber-800">{item.message}</p> : null}
              <div className="mt-2 flex flex-wrap items-center gap-2">
              {canRegister && item.availability === 'PENDING_REGISTRATION' ? <Link className="rounded border px-3 py-2 text-sm text-blue-800" href={rolloverRegistrationUrl(item, destinationYear, activeOrg?.id, user?.id)}>Register {formatCatalogLevel(item.canonical_snapshot.level ?? '')} {item.canonical_snapshot.subject_name ?? item.source_subject_name}</Link> : null}
              {canCancel && (item.state === 'PENDING' || item.state === 'REVIEW_REQUIRED') ? (
                <Button type="button" size="sm" variant="ghost" className="mt-2" ref={(node) => { triggerRefs.current[item.id] = node; }} onClick={() => { setReasonError(false); setCancelItemId(item.id); }} disabled={busy}>
                  Cancel deferred setup
                </Button>
              ) : null}
              </div>
          {cancelItemId === item.id ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-950">
              <label className="font-medium">
                Cancellation reason
                <input
                  ref={reasonRef}
                  aria-invalid={reasonError}
                  aria-describedby={`cancel-error-${item.id}`}
                  className="mt-1 block w-full rounded-md border border-red-300 bg-white px-3 py-2"
                  value={cancelReason}
                  onChange={(event) => { setCancelReason(event.target.value); setReasonError(false); }}
                />
              </label>
              {reasonError ? <p id={`cancel-error-${item.id}`} role="alert">Enter a cancellation reason.</p> : null}
              <p className="mt-1">This cancels deferred setup for {item.destination_cohort_name} in {destinationYear.name}; it does not undo learner progression.</p>
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" variant="danger" disabled={busy} onClick={() => void cancel()}>
                  Confirm cancellation
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setCancelItemId(null); setReasonError(false); triggerRefs.current[item.id]?.focus(); }}>
                  Keep pending
                </Button>
              </div>
            </div>
          ) : null}
            </details>
          ))}
          <p className="text-sm text-blue-950">
            {transition.pendingSubjectSetups.summary.available} available now ·{' '}
            {transition.pendingSubjectSetups.summary.pending} still pending ·{' '}
            {transition.pendingSubjectSetups.summary.review_required} need review
          </p>
          {transition.pendingSubjectSetups.summary.available > 0 ? (
            <Button type="button" onClick={() => void previewCompletion()} disabled={busy}>
              Preview setup completion
            </Button>
          ) : null}
          {completionPreview ? (
            <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-950">
              <p className="font-medium">{completionPreview.summary.available} subject setup item(s) will complete now.</p>
              <p className="mt-1">
                Learner progression will not replay. Current enrollment, choices, staffing, pathway eligibility, and effective dates are rechecked before writes.
              </p>
              <label className="mt-2 flex items-start gap-2">
                <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />{' '}
                Complete the reviewed available items using the shown effective dates.
              </label>
              <Button type="button" className="mt-3" disabled={!confirmed || busy} onClick={() => void complete()}>
                {transition.completingPendingSubjectSetups ? 'Completing subject setup…' : 'Complete available setup'}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 text-sm text-blue-900">No deferred subject setup remains.</p>
      )}
    </section>
  );
}
