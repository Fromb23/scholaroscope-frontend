import type { SchemeReviewSummary } from '@/app/core/types/schemes';
export function SchemeDeliverySummary({ metrics: m }: { metrics: SchemeReviewSummary['metrics'] }) {
  return (
    <p className="text-sm leading-7 theme-text">
      {m.planned} planned · {m.delivered} delivered · {m.partial} partially addressed ·{' '}
      {m.no_record} no delivery recorded · {m.upcoming} upcoming · {m.uncertain} coverage uncertain
      · {m.additional} additional{m.flexible ? ` · ${m.flexible} unallocated flexible slots` : ''}
    </p>
  );
}
