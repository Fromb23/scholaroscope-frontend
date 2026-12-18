'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { schemeApplicationMode } from '../lib/applicationContext';
import type { SchemeOfWork } from '@/app/core/types/schemes';
export function SchemeClassList({
  scheme,
  pathname,
  returnTo = '/schemes',
  selectedId,
  includeRetained = false,
}: {
  scheme: SchemeOfWork;
  pathname: string;
  returnTo?: string;
  selectedId?: number;
  includeRetained?: boolean;
}) {
  const [expanded, setExpanded] = useState(selectedId !== undefined);
  const id = useId();
  const classes = includeRetained ? scheme.applications : scheme.applications.filter((item) => item.status === 'ACTIVE');
  return (
    <section className="min-w-0 rounded-xl border theme-border">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl p-4 text-left font-medium theme-text theme-hover-surface focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        <span>{includeRetained ? 'Class applications' : 'Classes using this scheme'} · {classes.length}</span>
        <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0" />
      </button>
      <div id={id} hidden={!expanded} className="border-t theme-border p-2">
        <ul className="space-y-1">
          {classes.map((item) => (
            <li key={item.id}>
              <Link
                href={
                  pathname + '?' + new URLSearchParams({ application: String(item.id), returnTo, ...(schemeApplicationMode(scheme, item) === 'historical' ? { application_mode: 'historical' } : {}) })
                }
                aria-current={selectedId === item.id ? 'page' : undefined}
                className="flex min-h-14 flex-col gap-2 rounded-lg p-3 theme-text theme-hover-surface focus-visible:outline-2 focus-visible:outline-blue-500 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0 break-words font-medium">
                  {item.cohort_name || item.cohort_name_snapshot || 'Unnamed class'}
                  {selectedId === item.id ? (
                    <span className="block text-xs theme-subtle">Selected class</span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  {schemeApplicationMode(scheme, item) === 'historical' ? 'Open class history' : 'Open class scheme'}
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {classes.length === 0 ? (
          <p className="p-3 text-sm theme-subtle">{scheme.usage_state === 'ACTIVE_NOT_VISIBLE' ? 'Active class applications are outside your visible scope.' : 'No class applications are visible in this view.'}</p>
        ) : null}
      </div>
    </section>
  );
}
