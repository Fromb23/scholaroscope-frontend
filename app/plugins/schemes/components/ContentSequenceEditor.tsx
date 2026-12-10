'use client';

import { Button } from '@/app/components/ui/Button';
import { Select } from '@/app/components/ui/Select';
import type { SchemeContentSequenceEntry, SchemeSubjectStrandOption } from '@/app/core/types/schemes';

const states = [
  ['COVERAGE_UNKNOWN', 'Coverage unknown'],
  ['TEACHER_CONFIRMED_UNFINISHED', 'Teacher-confirmed unfinished'],
  ['PLANNED_DELIVERY_UNCONFIRMED', 'Planned; delivery unconfirmed'],
  ['MASTERY_FOLLOW_UP', 'Covered; mastery follow-up needed'],
  ['RESOLVED', 'Completed / resolved'],
] as const;

export function ContentSequenceEditor({ strands, value, capacity, onChange }: {
  strands: SchemeSubjectStrandOption[];
  value: SchemeContentSequenceEntry[];
  capacity: number;
  onChange: (sequence: SchemeContentSequenceEntry[]) => void;
}) {
  const topics = strands.flatMap((strand) => strand.sub_strands.map((topic) => ({
    id: topic.id, label: `${strand.source_grade ?? ''} · ${strand.name} · ${topic.name}`,
  })));
  const active = value.filter((entry) => !entry.deferred).length;
  function move(index: number, offset: number) {
    const next = [...value];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return <section className="space-y-3 rounded-lg border theme-border p-4">
    <h3 className="font-semibold theme-text">Ordered content sequence</h3>
    <p className="text-sm theme-subtle">Choose current or approved earlier-grade content. Coverage starts as unknown; a prior plan does not confirm delivery or mastery.</p>
    <Select label="Add content" value="" options={[
      { value: '', label: 'Choose a topic to append' },
      ...topics.map((topic) => ({ value: topic.id, label: topic.label })),
    ]} onChange={(event) => {
      const id = Number(event.target.value);
      if (id) onChange([...value, { entry_id: crypto.randomUUID(), sub_strand_id: id, coverage_state: 'COVERAGE_UNKNOWN', deferred: false }]);
    }} />
    <ol className="space-y-3">
      {value.map((entry, index) => <li key={entry.entry_id} className="space-y-2 rounded border theme-border p-3">
        <p className="text-sm theme-text">{index + 1}. {topics.find((topic) => topic.id === entry.sub_strand_id)?.label ?? 'Content no longer available'}</p>
        <Select label="Coverage" value={entry.coverage_state} options={states.map(([value, label]) => ({ value, label }))}
          onChange={(event) => onChange(value.map((item, position) => position === index ? { ...item, coverage_state: event.target.value as SchemeContentSequenceEntry['coverage_state'] } : item))} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
          <Button type="button" size="sm" disabled={index === value.length - 1} onClick={() => move(index, 1)}>Move down</Button>
          <Button type="button" size="sm" onClick={() => onChange(value.filter((_, position) => position !== index))}>Remove</Button>
          <label className="text-sm"><input type="checkbox" checked={entry.deferred} onChange={(event) => onChange(value.map((item, position) => position === index ? { ...item, deferred: event.target.checked } : item))} /> Defer beyond this term</label>
        </div>
      </li>)}
    </ol>
    <p className={active > capacity ? 'text-sm text-amber-700' : 'text-sm theme-subtle'}>
      {active} content entries · {capacity} available lessons{active > capacity ? ` · ${active - capacity} overflow; adjust or defer before generating.` : ''}
    </p>
  </section>;
}
