'use client';
import { useState } from 'react';
import { SchemeCapacitySummary } from './SchemeCapacitySummary';
import { Button } from '@/app/components/ui/Button';
import {
  useSchemeReview,
  useSchemeCapacityReview,
  useSchemeVersions,
  useSchemeSubjectStrands,
} from '@/app/core/hooks/useSchemes';
import type { SchemeOfWork, SchemeContentSequenceEntry } from '@/app/core/types/schemes';
import { ContentSequenceEditor } from './ContentSequenceEditor';
import { CarryForwardSuggestions } from './CarryForwardSuggestions';

export function SchemeReviewPanel({
  scheme,
  onChanged,
  mode = 'revision',
}: {
  scheme: SchemeOfWork;
  mode?: 'revision' | 'history';
  onChanged: () => Promise<void>;
}) {
  const [capacityPreview, setCapacityPreview] = useState<import('@/app/core/types/schemes').SchemeCapacity | null>(null);
  const capacityReview = useSchemeCapacityReview(scheme.id);
  const command = useSchemeReview(scheme);
  const versions = useSchemeVersions(scheme.id, scheme.revision);
  const { strands } = useSchemeSubjectStrands(scheme.cohort_subject);
  const [selected, setSelected] = useState<number[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sequence, setSequence] = useState<SchemeContentSequenceEntry[]>(
    scheme.curriculum_range?.sequence ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(action: 'approve' | 'reopen' | 'adapt' | 'review_capacity') {
    setBusy(true);
    setError(null);
    try {
      await command.submit((operation_id) => ({
        operation_id,
        expected_revision: scheme.revision ?? 0,
        action,
        ...(action === 'review_capacity' ? { capacity_identity: capacityPreview?.identity } : {}),
        ...(action === 'adapt' ? { curriculum_range: { sequence }, entry_ids: selected } : {}),
      }));
      setEditing(false);
      await onChanged();
    } catch {
      setError(
        'The scheme could not be saved. Refresh to check for changes, then retry the same reviewed action.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded border theme-border p-4">
      <h2 className="font-semibold">Revision tools and version history</h2>
      {capacityPreview ? <SchemeCapacitySummary capacity={capacityPreview} /> : null}
      <div hidden={mode === 'history'}>
        <p>
          {scheme.approved_revision != null
            ? 'Approved scheme. Reopen for a reviewed revision before changing upcoming work.'
            : 'Draft content can be revised here. Formal approval requires an independent authorized reviewer.'}
        </p>
        {error ? <p role="alert">{error}</p> : null}
        {!scheme.is_historical &&
        (scheme.can_edit === true || scheme.can_approve === true || scheme.can_reopen === true) ? (
          <div className="flex flex-wrap gap-2">
            {(scheme.approved_revision != null ? scheme.can_reopen : scheme.can_approve) ===
            true ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => void save(scheme.approved_revision != null ? 'reopen' : 'approve')}
              >
                {busy
                  ? 'Saving reviewed scheme...'
                  : scheme.approved_revision != null
                    ? 'Reopen for reviewed revision'
                    : 'Approve reviewed draft'}
              </Button>
            ) : null}
            {scheme.approved_revision == null && scheme.can_edit === true ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  setSequence([]);
                  setSelected([]);
                  setConfirmed(false);
                  setEditing(!editing);
                }}
              >
                Review content sequence
              </Button>
            ) : null}
            {scheme.approved_revision == null && scheme.can_edit === true ? <Button type="button" disabled={busy} onClick={async () => {
                if (capacityPreview) { await save('review_capacity'); setCapacityPreview(null); return; }
                setBusy(true);
                try { const result = await capacityReview.refetch(); if (result.data) setCapacityPreview(result.data); }
                catch { setError('Capacity could not be loaded. Retry this review.'); }
                finally { setBusy(false); }
              }}>{capacityPreview ? 'Apply reviewed capacity' : 'Review calendar capacity'}</Button> : null}
            {command.hasPendingOperation ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  void command
                    .resolvePendingOperation()
                    .then(() => onChanged())
                    .catch(() =>
                      setError(
                        'Retry could not be confirmed. Keep this pending action and refresh.',
                      ),
                    )
                }
              >
                Recover pending review
              </Button>
            ) : null}
          </div>
        ) : null}
        {editing ? (
          <>
            <p>
              Select unfinished slots to replace. All unselected and delivered entries retain their
              content, allocation and links. Missing delivery is unknown, not completed.
            </p>
            <ul>
              {scheme.entries?.map((entry) => (
                <li key={entry.id}>
                  <label>
                    <input
                      type="checkbox"
                      disabled={entry.can_regenerate !== true}
                      checked={selected.includes(entry.id)}
                      onChange={(event) => {
                        setSelected((ids) =>
                          event.target.checked
                            ? [...ids, entry.id]
                            : ids.filter((id) => id !== entry.id),
                        );
                        setConfirmed(false);
                      }}
                    />
                    Week {entry.week_number}, lesson {entry.lesson} - {entry.sub_strand} -{' '}
                    {entry.can_regenerate
                      ? 'Delivery unknown / unfinished; available for review'
                      : 'Preserved: delivery or prepared lesson reference'}
                  </label>
                </li>
              ))}
            </ul>
            <p>
              {selected.length} slots will change; {(scheme.entries?.length ?? 0) - selected.length}{' '}
              entries remain unchanged.
            </p>
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />{' '}
              I reviewed the preserved entries and replacement sequence.
            </label>
            <CarryForwardSuggestions
              streamIds={scheme.applications
                .filter((item) => item.status === 'ACTIVE')
                .map((item) => item.cohort_subject)}
              onAccept={(entry) =>
                setSequence((current) =>
                  current.some((item) => item.sub_strand_id === entry.sub_strand_id)
                    ? current
                    : [...current, entry],
                )
              }
            />
            <ContentSequenceEditor
              strands={strands}
              value={sequence}
              streams={scheme.applications
                .filter((item) => item.status === 'ACTIVE')
                .map((item) => ({ id: item.cohort_subject, label: item.cohort_name }))}
              capacity={selected.length}
              onChange={(next) => {
                setSequence(next);
                setConfirmed(false);
              }}
            />
            <Button
              type="button"
              disabled={busy || !sequence.length || !selected.length || !confirmed}
              onClick={() => void save('adapt')}
            >
              Save reviewed sequence
            </Button>
          </>
        ) : null}
      </div>
      <details open={mode === 'history'}>
        <summary>Previously approved versions</summary>
        {versions.isLoading ? <p>Loading approved scheme versions...</p> : null}
        {versions.isError ? (
          <p>
            Versions could not be loaded.{' '}
            <Button type="button" onClick={() => void versions.refetch()}>
              Retry versions
            </Button>
          </p>
        ) : null}
        {versions.data?.map((version) => (
          <details key={version.revision}>
            <summary>
              Approved version {version.revision} · {version.snapshot.title}
            </summary>
            <ol>
              {version.snapshot.entries?.map((entry) => (
                <li key={entry.id}>
                  Week {entry.week_number}, lesson {entry.lesson} · {entry.sub_strand} ·{' '}
                  {entry.lesson_learning_outcomes}
                </li>
              ))}
            </ol>
          </details>
        ))}
        {!versions.isLoading && !versions.isError && !versions.data?.length ? (
          <p>
            No approved versions have been recorded. Existing legacy content remains available
            above.
          </p>
        ) : null}
      </details>
    </section>
  );
}
