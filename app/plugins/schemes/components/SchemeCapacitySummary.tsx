import type { SchemeCapacity } from '@/app/core/types/schemes';

export function SchemeCapacitySummary({ capacity }: { capacity: SchemeCapacity }) {
  return <details><summary>Weekly teaching capacity</summary>
    <ul>{capacity.weeks.map((week) => <li key={week.week_number}>
      Week {week.week_number}: {week.available} of {week.baseline} lessons available
      {week.lost ? ` — ${week.lost} affected by ${week.events.filter(event => event.affects_learning).map(event => event.title).join(', ') || 'term boundaries'}` : ''}
      {week.method === 'ESTIMATED' ? ' (Estimated capacity)' : ' (Timetable)'}
    </li>)}</ul>
    {[...new Set(capacity.weeks.flatMap(week => week.ambiguities))].map(text => <p key={text} className="text-sm theme-subtle">{text}</p>)}
  </details>;
}
