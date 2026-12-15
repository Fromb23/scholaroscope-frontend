'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSchemeReviews } from '@/app/core/hooks/useSchemeReviews';
import { Card } from '@/app/components/ui/Card';
import { Button } from '@/app/components/ui/Button';
import { buildSchemeReviewHref } from '../lib/reviewNavigation';
import { SchemeDeliverySummary } from './SchemeDeliverySummary';
import { useAuth } from '@/app/context/AuthContext';
import { getProductCapability } from '@/app/core/lib/productCapabilities';

export function TeacherSchemeSummary() {
  const query = useSchemeReviews();
  const pathname = usePathname();
  const params = useSearchParams();
  const returnTo = `${pathname}${params.size ? `?${params}` : ''}`;
  const data = query.data && 'results' in query.data ? query.data : undefined;
  const { capabilities } = useAuth();
  if (getProductCapability(capabilities, 'schemes')?.enabled === false) return null;
  return (
    <Card className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold theme-text">Schemes at a glance</h2>
          <p className="text-sm theme-muted">Recorded delivery, not learner mastery.</p>
        </div>
        <Link className="theme-link font-medium" href="/schemes">
          View all schemes
        </Link>
      </div>
      {query.isLoading ? (
        <p role="status">Loading scheme summaries…</p>
      ) : query.isError ? (
        <div role="alert">
          <p>Scheme delivery summaries could not be loaded.</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Retry summaries
          </Button>
        </div>
      ) : data?.historical_only ? (
        <p>
          No applicable current term. Previous schemes remain available through View all schemes.
        </p>
      ) : !data?.results.length ? (
        <p>
          No schemes are available for your current teaching scope. Open all schemes to check
          planning and previous terms.
        </p>
      ) : (
        data.results.map((row) => (
          <div
            key={row.application}
            className="flex flex-col gap-2 border-t theme-border py-3 md:flex-row md:items-center md:justify-between"
          >
            <div className="md:w-1/3">
              <h3 className="font-semibold theme-text">
                {row.level} · {row.subject}
              </h3>
              <p className="text-sm theme-muted">
                {row.class_name} · {row.term_name}
                {row.review_ready ? ' · Term review ready' : ''}
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <SchemeDeliverySummary metrics={row.metrics} />
            </div>
            <Link
              className="theme-button-secondary theme-focus-ring rounded-lg px-4 py-2 text-center text-sm font-semibold"
              href={buildSchemeReviewHref(row.scheme, row.application, returnTo)}
            >
              View review →
            </Link>
          </div>
        ))
      )}
      {data && data.count > data.results.length ? (
        <p className="text-sm theme-muted">
          Showing {data.results.length} of {data.count} class applications, prioritizing records
          needing attention.
        </p>
      ) : null}
    </Card>
  );
}
