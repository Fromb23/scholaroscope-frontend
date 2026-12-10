'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/app/components/ui/Button';
import { Select } from '@/app/components/ui/Select';
import { usePrepareSchemeLesson } from '@/app/core/hooks/useSchemes';
import type { SchemeOfWork, SchemeEntry } from '@/app/core/types/schemes';

export function PrepareEntryLesson({ scheme, entry, returnTo }: { scheme: SchemeOfWork; entry: SchemeEntry; returnTo?: string }) {
  const router = useRouter();
  const command = usePrepareSchemeLesson(entry.id);
  const units = (entry.curriculum_metadata?.units ?? []) as Array<{ stream_ids?: number[] }>;
  const streams = scheme.applications.filter((item) => item.status === 'ACTIVE' && units.every((unit) => !unit.stream_ids?.length || unit.stream_ids.includes(item.cohort_subject)));
  const [stream, setStream] = useState(streams.length === 1 ? String(streams[0].cohort_subject) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function prepare() {
    setBusy(true); setError(false);
    try {
      const result = await command.submit((operation_id) => ({ operation_id, cohort_subject: Number(stream), expected_revision: scheme.revision ?? 0 }));
      router.push(`/lesson-plans/${result.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`);
    } catch { setError(true); } finally { setBusy(false); }
  }
  return <div className="space-y-2">
    {streams.length > 1 ? <Select label="Prepare lesson for stream" value={stream} onChange={(event) => setStream(event.target.value)}
      options={[{ value: '', label: 'Choose a participating stream' }, ...streams.map((item) => ({ value: item.cohort_subject, label: item.cohort_name }))]} /> : null}
    <Button type="button" disabled={busy || !stream} onClick={() => void prepare()}>{busy ? 'Preparing lesson draft...' : 'Prepare lesson from this entry'}</Button>
    {error ? <p role="alert">The lesson draft could not be confirmed. Check stream participation and current teaching readiness, then retry this action safely.</p> : null}
  </div>;
}
