'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSchemeReviews } from '@/app/core/hooks/useSchemeReviews';
import { Button } from '@/app/components/ui/Button';
import { buildSessionDetailHref } from '@/app/core/lib/operationalDetailNavigation';
import { SchemeDeliverySummary } from './SchemeDeliverySummary';

const filters = [
  ['all', 'All records'],
  ['delivered', 'Delivered'],
  ['partial', 'Partially addressed'],
  ['no_record', 'No delivery recorded'],
  ['upcoming', 'Upcoming'],
  ['uncertain', 'Coverage uncertain'],
  ['additional', 'Additional teaching'],
  ['reflections', 'Reflections'],
] as const;
const labels = Object.fromEntries(filters);
export function SchemeTermReview({ scheme, application }: { scheme: number; application: number }) {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams();
  const state = search.get('review_state') ?? 'all';
  const page = Math.max(1, Number(search.get('review_page')) || 1);
  const query = useSchemeReviews({ scheme, application, state, page, historical: search.get('application_mode') === 'historical' });
  const data = query.data && 'records' in query.data ? query.data : undefined;
  const returnTo = `${path}?${search}`;
  const navigate = (state: string, page: number) => {
    const params = new URLSearchParams(search.toString());
    params.set('review_state', state);
    params.set('review_page', String(page));
    router.push(`${path}?${params}`);
  };
  if (query.isLoading) return <p role="status">Loading term review…</p>;
  if (query.isError)
    return (
      <div role="alert" className="rounded-lg border theme-border p-4">
        <p>Term review could not be loaded. Delivery totals are unavailable.</p>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Retry review
        </Button>
      </div>
    );
  if (!data) return <p>Select a class application to review recorded teaching.</p>;
  return (
    <section aria-label="Plan and delivery review" className="space-y-4 theme-text">
      <h2 className="text-xl font-semibold">Plan and delivery review</h2>
      <p className="text-sm">
        {data.class_name} · {data.term_name}
        {data.review_ready ? ' · Term review ready — review your recorded teaching.' : ''}
      </p>
      <div className="rounded-lg border theme-border p-3">
        <SchemeDeliverySummary metrics={data.metrics} />
      </div>
      <p className="text-sm theme-muted">
        Delivery is based on recorded outcome coverage; it does not imply learner mastery. Prepared
        lessons and session completion alone do not establish full delivery.
      </p>
      <div className="flex flex-wrap gap-2" aria-label="Filter review records">
        {filters.map(([key, label]) => (
          <Button
            key={key}
            variant={state === key ? 'primary' : 'secondary'}
            aria-pressed={state === key}
            onClick={() => navigate(key, 1)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="space-y-3">
        {data.records.length ? (
          data.records.map((record) => (
            <article
              key={record.id}
              className="grid gap-3 rounded-lg border theme-border p-4 md:grid-cols-[2fr_1fr_2fr]"
            >
              <div>
                <h3 className="font-semibold">{record.focus}</h3>
                <p className="text-sm theme-muted">
                  Planned week {record.week}
                  {record.additional ? ' · Additional teaching' : ''}
                </p>
              </div>
              <p className="text-sm">{labels[record.state]}</p>
              <div className="space-y-2 text-sm">
                {record.preparation?.lesson_plan ? (
                  <Link
                    className="theme-link block"
                    href={`/lesson-plans/${record.preparation.lesson_plan.id}?${new URLSearchParams({ returnTo })}`}
                  >
                    View preparation: {record.preparation.lesson_plan.title}
                  </Link>
                ) : null}
                {record.sessions.map((session) => (
                  <Link
                    key={session.id}
                    className="theme-link block"
                    href={buildSessionDetailHref(session.id, {
                      authorityMode: 'teaching',
                      returnTo,
                    })}
                  >
                    {session.title} · {session.date} — session, reflection & evidence
                  </Link>
                ))}
                {!record.sessions.length ? (
                  <Link
                    className="theme-link block"
                    href={`${path}?${new URLSearchParams({ ...Object.fromEntries(search), view: 'weekly-plan', week: String(record.week_id), entry: String(record.id) })}`}
                  >
                    View planned lesson
                  </Link>
                ) : null}
                {record.reflection ? (
                  <details open={state === 'reflections'}>
                    <summary>Reflection</summary>
                    <p className="whitespace-pre-wrap">{record.reflection}</p>
                  </details>
                ) : null}
              </div>
            </article>
          ))
        ) : (
          <p>No records match this filter.</p>
        )}
      </div>
      <nav aria-label="Review pages" className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={page <= 1} onClick={() => navigate(state, page - 1)}>
          Previous records
        </Button>
        <span role="status">
          Page {page} · {data.count} records
        </span>
        <Button
          variant="secondary"
          disabled={page * 20 >= data.count}
          onClick={() => navigate(state, page + 1)}
        >
          Next records
        </Button>
      </nav>
      <p role="note" className="rounded-lg border theme-border p-4">
        Missing records do not prove a lesson was not taught. Review before planning next term.
        Unallocated flexible capacity is separate from curriculum content.
      </p>
      <div className="border-t theme-border pt-4">
        <h3 className="font-semibold">Use this review next term</h3>
        <p className="text-sm theme-muted">
          Choose what to revisit, continue or replace. Nothing is carried forward automatically.
        </p>
        {data.next_term ? (
          <Link
            className="theme-link inline-block py-3 font-semibold"
            href={`/schemes/new?${new URLSearchParams({ cohort_subject: String(data.next_term.cohort_subject), term: String(data.next_term.id), returnTo })}`}
          >
            Prepare next term’s scheme · {data.next_term.name}
          </Link>
        ) : (
          <p className="mt-2 text-sm">
            Next-term preparation becomes available when an eligible planning term and teaching
            authority are available.
          </p>
        )}
      </div>
    </section>
  );
}
