'use client';

import { useState } from 'react';
import { requiredSchemeLessons } from '@/app/plugins/schemes/lib/adaptive';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { Select } from '@/app/components/ui/Select';
import type {
  SchemeContentSequenceEntry,
  SchemeSubjectStrandOption,
} from '@/app/core/types/schemes';

const states = [
  ['COVERAGE_UNKNOWN', 'Coverage unknown'],
  ['TEACHER_CONFIRMED_UNFINISHED', 'Teacher-confirmed unfinished'],
  ['PLANNED_DELIVERY_UNCONFIRMED', 'Planned; delivery unconfirmed'],
  ['MASTERY_FOLLOW_UP', 'Mastery follow-up; review delivery separately'],
  ['RESOLVED', 'Completed / resolved'],
] as const;

export function ContentSequenceEditor({
  strands,
  value,
  capacity,
  onChange,
  streams = [],
  assistedPacing = false,
}: {
  strands: SchemeSubjectStrandOption[];
  value: SchemeContentSequenceEntry[];
  capacity: number | null;
  assistedPacing?: boolean;
  streams?: Array<{ id: number; label: string }>;
  onChange: (sequence: SchemeContentSequenceEntry[]) => void;
}) {
  const [allowRepeat, setAllowRepeat] = useState(false);
  const topics = strands.flatMap((strand) =>
    strand.sub_strands.map((topic) => ({
      id: topic.id,
      label: `${strand.source_grade ?? ''} ? ${strand.source_subject ?? ''} · ${strand.name} · ${topic.name}`,
    })),
  );
  const active = requiredSchemeLessons(value);
  function move(index: number, offset: number) {
    const next = [...value];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return (
    <section id="scheme-catalogue" className="space-y-3 rounded-lg border theme-border p-4">
      <h3 className="font-semibold theme-text">Adjust topic sequence</h3>
      <p className="text-sm theme-subtle">
        Choose current or compatible earlier-grade catalogue content for the current class and term.
        No previous scheme is required. Coverage starts as unknown; a prior plan does not confirm
        delivery or mastery.
      </p>
      <Select
        label="Add content"
        value=""
        options={[
          { value: '', label: 'Choose a topic to append' },
          ...topics
            .filter(
              (topic) => allowRepeat || !value.some((entry) => entry.sub_strand_id === topic.id),
            )
            .map((topic) => ({ value: topic.id, label: topic.label })),
        ]}
        onChange={(event) => {
          const id = Number(event.target.value);
          if (id)
            onChange([
              ...value,
              {
                origin: 'ADDITION',
                ...(assistedPacing ? {} : { estimated_lessons: 1 }),
                entry_id: crypto.randomUUID(),
                sub_strand_id: id,
                coverage_state: 'COVERAGE_UNKNOWN',

                deferred: false,
              },
            ]);
        }}
      />
      <ol className="space-y-3">
        {value.map((entry, index) => (
          <li key={entry.entry_id} className="space-y-2 rounded border theme-border p-3">
            <p className="text-sm theme-text">
              {index + 1}.{' '}
              {topics.find((topic) => topic.id === entry.sub_strand_id)?.label ??
                'Content no longer available'}
            </p>
            <details>
              <summary>Adjust pacing, coverage and participation</summary>
              <Select
                label="Coverage"
                value={entry.coverage_state}
                options={states.map(([value, label]) => ({ value, label }))}
                onChange={(event) =>
                  onChange(
                    value.map((item, position) =>
                      position === index
                        ? {
                            ...item,
                            coverage_state: event.target
                              .value as SchemeContentSequenceEntry['coverage_state'],
                          }
                        : item,
                    ),
                  )
                }
              />
              <Input
                label={assistedPacing ? 'Suggested lessons (editable)' : 'Lessons for this content'}
                type="number"
                min={1}
                max={100}
                value={entry.estimated_lessons ?? ''}
                onChange={(event) =>
                  onChange(
                    value.map((item, position) =>
                      position === index
                        ? { ...item, estimated_lessons: Number(event.target.value) || 1 }
                        : item,
                    ),
                  )
                }
              />
              {streams.length > 1 ? (
                <Select
                  label="Content participation"
                  value={entry.stream_ids?.length === 1 ? String(entry.stream_ids[0]) : ''}
                  options={[
                    { value: '', label: 'Shared content for all selected streams' },
                    ...streams.map((stream) => ({
                      value: stream.id,
                      label: `Addition for ${stream.label}`,
                    })),
                  ]}
                  onChange={(event) =>
                    onChange(
                      value.map((item, position) =>
                        position === index
                          ? {
                              ...item,
                              stream_ids: event.target.value ? [Number(event.target.value)] : [],
                              ...(event.target.value &&
                              !item.stream_ids?.includes(Number(event.target.value))
                                ? { follow_up_ids: [] }
                                : {}),
                            }
                          : item,
                      ),
                    )
                  }
                />
              ) : null}
              {entry.stream_ids?.length ? (
                <p className="text-xs theme-subtle">
                  Stream-specific addition; learner evidence and delivery remain separate.
                </p>
              ) : null}
            </details>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                size="sm"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                Move up
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={index === value.length - 1}
                onClick={() => move(index, 1)}
              >
                Move down
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  onChange(
                    entry.origin === 'RANGE'
                      ? value.map((item, position) =>
                          position === index ? { ...item, deferred: true } : item,
                        )
                      : value.filter((_, position) => position !== index),
                  )
                }
              >
                {entry.origin === 'RANGE' ? 'Defer range topic' : 'Remove'}
              </Button>
              <label className="text-sm">
                <input
                  type="checkbox"
                  checked={entry.deferred}
                  onChange={(event) =>
                    onChange(
                      value.map((item, position) =>
                        position === index ? { ...item, deferred: event.target.checked } : item,
                      ),
                    )
                  }
                />{' '}
                Defer beyond this term
              </label>
            </div>
          </li>
        ))}
      </ol>
      <label className="text-sm">
        <input
          type="checkbox"
          checked={allowRepeat}
          onChange={(event) => setAllowRepeat(event.target.checked)}
        />{' '}
        Allow repeated content for deliberate practice
      </label>

      <p
        className={
          capacity !== null && active > capacity ? 'text-sm text-amber-700' : 'text-sm theme-subtle'
        }
      >
        {value.some((entry) => !entry.deferred && entry.estimated_lessons === undefined)
          ? 'New topics await pacing; explicit allocations: '
          : ''}
        {active} planned lessons ·{' '}
        {capacity === null
          ? 'Capacity unknown; complete calendar and teaching load'
          : `${capacity} available lessons`}
        {capacity !== null && active > capacity
          ? ` · ${active - capacity} overflow; adjust or defer before generating.`
          : ''}
      </p>
    </section>
  );
}
