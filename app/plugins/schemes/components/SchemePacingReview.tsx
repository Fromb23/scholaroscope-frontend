import type { SchemePacingPlan } from '@/app/core/types/schemes';
import { SchemeCapacitySummary } from './SchemeCapacitySummary';

export function SchemePacingReview({ plan }: { plan: SchemePacingPlan }) {
  const flexibleWeeks = plan.flexible_slots.reduce<Record<number, number>>((weeks, slot) => {
    weeks[slot.week_number] = (weeks[slot.week_number] ?? 0) + 1;
    return weeks;
  }, {});
  return (
    <section aria-label="Reviewed pacing plan" className="space-y-3">
      {plan.weekly_capacity ? <SchemeCapacitySummary capacity={plan.weekly_capacity} /> : null}
      <p>
        {plan.planned_use} planned lessons of {plan.capacity} available;{' '}
        {plan.flexible_slots.length} flexible slots.
      </p>
      <ol>
        {plan.sequence.map((entry) => {
          const lessons = plan.progression.filter((row) => row.entry_id === entry.entry_id);
          const carry = plan.carry_forward.find((row) => row.entry_id === entry.entry_id);
          return (
            <li key={entry.entry_id}>
              {lessons[0]?.topic ?? carry?.topic} -{' '}
              {entry.origin === 'RANGE'
                ? 'Original range'
                : entry.origin === 'CARRY_FORWARD'
                  ? 'Carried forward'
                  : 'Added content'}{' '}
              ? {entry.estimated_lessons} lessons -{' '}
              {carry
                ? 'Carry forward'
                : `Weeks ${[...new Set(lessons.map((row) => row.week_number))].join(', ')}`}
            </li>
          );
        })}
      </ol>
      <details>
        <summary>Lesson progression</summary>
        <ol>
          {plan.progression.map((row) => (
            <li key={`${row.week_number}-${row.lesson}`}>
              Week {row.week_number}, lesson {row.lesson}: {row.topic} - {row.focus}
            </li>
          ))}
        </ol>
      </details>
      {plan.flexible_slots.length ? (
        <details>
          <summary>Flexible teaching time</summary>
          <p>
            {Object.entries(flexibleWeeks)
              .map(([week, count]) => `Week ${week}: ${count} slots`)
              .join('; ')}
          </p>
        </details>
      ) : null}
      {plan.assumptions.map((text) => (
        <p key={text} className="text-sm theme-subtle">
          {text}
        </p>
      ))}
    </section>
  );
}
