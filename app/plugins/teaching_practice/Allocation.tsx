import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { Choice, Notes, Task, labels, number, value } from './TPControls';
import { useAllocation, useConfig, useDiscovery } from './useSupervision';
import { useTPRead } from './useTPRead';
import { oversightAPI, type RosterRow } from './supervisionApi';
import { section, List } from './teachingRecords';

type Send = ReturnType<typeof useAllocation>['send'];
type Option = { value: number; label: string };
type Props = {
  period: number;
  regions: Option[];
  zones: Option[];
  zoneRelations?: { value: number; regionId: number }[];
  rows: RosterRow[];
  send: Send;
};
const identity = (
  <>
    <Input name="code" label="Unique code" required maxLength={64} />
    <Input name="name" label="Name" required maxLength={200} />
  </>
);
const named = (f: FormData) => ({ code: value(f, 'code'), name: value(f, 'name') });
const label = (items: Option[], id: number | null) =>
  items.find((item) => item.value === id)?.label ?? 'Reference ' + id;
export function Geography({ period, regions, zones, zoneRelations = [], send }: Props) {
  const rules = useConfig(period, 'rules');
  const [selectedRegion, setSelectedRegion] = useState<number | null>(null);
  const [form, setForm] = useState<'region' | 'zone' | null>(null);
  const selected = regions.find((region) => region.value === selectedRegion) ?? regions[0];
  const visibleZones = selected
    ? zones.filter((zone) =>
        zoneRelations.some(
          (relation) => relation.value === zone.value && relation.regionId === selected.value,
        ),
      )
    : [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Regions and zones</h3>
          <p className="text-sm theme-text-muted">
            Choose a region to see its zones and configure placement areas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setForm('region')}>
            Create region
          </Button>
          <Button disabled={!regions.length} onClick={() => setForm('zone')}>
            Create zone
          </Button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section className="theme-surface rounded-lg border theme-border p-4">
          <h4 className="mb-3 font-semibold">Regions ({regions.length})</h4>
          {!regions.length ? (
            <p className="text-sm theme-text-muted">No regions configured.</p>
          ) : (
            <div className="space-y-2">
              {regions.map((region) => (
                <Button
                  key={region.value}
                  variant={selected?.value === region.value ? 'primary' : 'secondary'}
                  className="w-full justify-start"
                  onClick={() => setSelectedRegion(region.value)}
                >
                  {region.label}
                </Button>
              ))}
            </div>
          )}
        </section>
        <section className="theme-surface rounded-lg border theme-border p-4">
          <h4 className="mb-3 font-semibold">
            {selected ? 'Zones in ' + selected.label : 'Zones'}
          </h4>
          {!selected ? (
            <p className="text-sm theme-text-muted">Select or create a region first.</p>
          ) : !visibleZones.length ? (
            <p className="text-sm theme-text-muted">No zones in this region yet.</p>
          ) : (
            <ul className="space-y-2">
              {visibleZones.map((zone) => (
                <li key={zone.value} className="theme-surface-muted rounded-lg px-3 py-2">
                  {zone.label.split(' / ')[0]}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {form && (
        <div className="theme-surface rounded-lg border theme-border p-4">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="font-semibold">Create {form}</h4>
            <Button variant="ghost" size="sm" onClick={() => setForm(null)}>
              Close form
            </Button>
          </div>
          <Task
            label={form === 'region' ? 'Save region' : 'Save zone'}
            submit={(f) =>
              void send(
                form,
                form === 'region' ? named(f) : { ...named(f), region_id: number(f, 'region') },
              )
            }
          >
            {form === 'zone' && (
              <Choice
                name="region"
                label="Parent region"
                options={regions}
                initial={selected?.value}
              />
            )}
            {identity}
          </Task>
        </div>
      )}
      <article className={section}>
        <h4>Exact allocation rules</h4>
        <p>
          Matching registrations join their zone automatically. Changes apply to future matches and
          backfill.
        </p>
        <List more={rules.more} empty={!rules.rows.length}>
          {rules.rows.map((r) => (
            <p key={r.id}>
              {r.county} / {r.constituency} → {label(zones, r.zone_id)}
            </p>
          ))}
        </List>
        <Task
          label="Save allocation rule"
          submit={(f) =>
            void send('rule', {
              county: value(f, 'county'),
              constituency: value(f, 'constituency'),
              zone_id: number(f, 'zone'),
              reason: value(f, 'reason'),
            })
          }
        >
          <Input name="county" label="County (exact spelling)" required maxLength={100} />
          <Input
            name="constituency"
            label="Constituency (exact spelling)"
            required
            maxLength={100}
          />
          <Choice name="zone" label="Destination zone" options={zones} />
          <Input name="reason" label="Reason when changing an existing rule" optional />
        </Task>
      </article>
    </div>
  );
}

export function Responsibilities({ period, regions, zones, rows, send }: Props) {
  const lecturers = useDiscovery('lecturers', { period_id: period });
  const assignments = useConfig(period, 'assignments');
  const [scope, setScope] = useState('');
  const participants = rows.map((r) => ({
    value: r.id,
    label: r.name + ' · ' + r.registration_number,
  }));
  const options = scope === 'ZONE' ? zones : scope === 'REGION' ? regions : participants;
  return (
    <>
      <Task
        label="Assign lecturer"
        submit={(f) =>
          void send('assign', {
            scope,
            supervisor_id: number(f, 'lecturer'),
            ...(scope === 'PERIOD'
              ? {}
              : {
                  [scope === 'REGION'
                    ? 'region_id'
                    : scope === 'ZONE'
                      ? 'zone_id'
                      : 'enrollment_id']: number(f, 'target'),
                }),
          })
        }
      >
        <Choice
          name="lecturer"
          label="Eligible lecturer"
          options={lecturers.rows.map((l) => ({
            value: l.id,
            label: l.display_name_snapshot + ' · ' + l.id,
          }))}
        />
        {lecturers.more}
        <Choice
          name="scope"
          label="Supervision scope"
          options={labels(['PERIOD', 'REGION', 'ZONE', 'PARTICIPANT'])}
          onChange={setScope}
        />
        {scope && scope !== 'PERIOD' && (
          <Choice
            key={scope}
            name="target"
            label={scope === 'PARTICIPANT' ? 'Student teacher on this roster page' : scope}
            options={options}
          />
        )}
      </Task>
      <List more={assignments.more} empty={!assignments.rows.length}>
        {assignments.rows.map((a) => (
          <article key={a.id} className={section}>
            <p>
              {a.supervisor_name_snapshot} · {a.scope}{' '}
              {a.region_id
                ? label(regions, a.region_id)
                : a.zone_id
                  ? label(zones, a.zone_id)
                  : a.enrollment_id
                    ? label(participants, a.enrollment_id)
                    : ''}
            </p>
            {a.revoked_at || a.ends_at ? (
              <p>Ended · {a.revoked_at ?? a.ends_at}</p>
            ) : (
              <details>
                <summary>Revoke assignment</summary>
                <p>Pending visits under this assignment will be cancelled.</p>
                <Task
                  danger
                  label="Confirm revocation"
                  submit={(f) => void send('revoke', { id: a.id, reason: value(f, 'reason') })}
                >
                  <Input name="reason" label="Revocation reason" required />
                </Task>
              </details>
            )}
          </article>
        ))}
      </List>
    </>
  );
}

export function Policy({ period, send }: Pick<Props, 'period' | 'send'>) {
  const policy = useTPRead(['allocation', period, 'policy'], () => oversightAPI.policy(period));
  const [count, setCount] = useState<number>();
  if (policy.error) return <AppErrorBanner error={policy.error} onAction={policy.reload} />;
  if (!policy.data) return <p>Loading policy…</p>;
  const rubric = policy.data.rubric;
  const criteria = rubric.criteria ?? [];
  const size = count ?? (criteria.length || 1);
  return (
    <article className={section}>
      <p>
        {rubric.reference
          ? 'Current policy · ' + rubric.reference + ' · ' + rubric.version
          : 'Current policy · Observation only'}
      </p>
      <p>New drafts copy the approved policy. Use a new version for changed criteria.</p>
      <Task
        label="Save approved rubric"
        submit={(f) =>
          void send('rubric', {
            rubric: {
              reference: value(f, 'reference'),
              version: value(f, 'version'),
              criteria: Array.from({ length: size }, (_, i) => ({
                key: value(f, 'key' + i),
                label: value(f, 'label' + i),
                options: value(f, 'options' + i)
                  .split(/\r?\n/)
                  .map((v) => v.trim())
                  .filter(Boolean),
              })),
            },
          })
        }
      >
        <Input
          name="reference"
          label="Institutional reference"
          defaultValue={rubric.reference}
          required
        />
        <Input name="version" label="Version" defaultValue={rubric.version} required />
        {Array.from({ length: size }, (_, i) => (
          <fieldset className="space-y-2 border-t pt-2" key={i}>
            <legend>Criterion {i + 1}</legend>
            <Input
              name={'key' + i}
              label="Unique criterion key"
              defaultValue={criteria[i]?.key}
              required
            />
            <Input
              name={'label' + i}
              label="Criterion label"
              defaultValue={criteria[i]?.label}
              required
            />
            <Notes
              name={'options' + i}
              label="Approved responses (one per line, up to 30)"
              initial={criteria[i]?.options.join('\n')}
            />
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          {size < 100 && (
            <Button variant="secondary" type="button" onClick={() => setCount(size + 1)}>
              Add criterion
            </Button>
          )}
          {size > 1 && (
            <Button variant="secondary" type="button" onClick={() => setCount(size - 1)}>
              Remove last criterion
            </Button>
          )}
        </div>
      </Task>
      {rubric.reference && (
        <Task label="Use observation only" submit={() => void send('rubric', { rubric: {} })}>
          <label>
            <input type="checkbox" required /> Remove the rubric for future drafts
          </label>
        </Task>
      )}
    </article>
  );
}

export function Backfill({
  rows,
  send,
  zones,
}: {
  rows: RosterRow[];
  send: Send;
  zones: Option[];
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [result, setResult] = useState('');
  const active = rows.filter((r) => r.enrollment_status === 'ACTIVE');
  const ids = active.filter((r) => selected.includes(r.id)).map((r) => r.id);
  async function apply(f?: FormData) {
    const response = f
      ? await send('allocate', {
          enrollment_ids: ids,
          zone_id: number(f, 'zone'),
          reason: value(f, 'reason'),
        })
      : await send('auto_allocate', { enrollment_ids: ids });
    if (response) {
      setResult(
        (response.allocated?.length ?? 0) +
          ' allocated · ' +
          (response.unchanged?.length ?? 0) +
          ' unchanged · ' +
          (response.cancelled_pending_visits ?? 0) +
          ' pending visits cancelled',
      );
      setSelected([]);
    }
  }
  return (
    <details className={section}>
      <summary>Allocate or correct this page (up to 100)</summary>
      <Button
        variant="secondary"
        onClick={() => setSelected(active.filter((r) => !r.zone_id).map((r) => r.id))}
      >
        Select all without a zone
      </Button>
      <div className="max-h-56 overflow-y-auto">
        {active.map((r) => (
          <label key={r.id} className="block">
            <input
              type="checkbox"
              checked={ids.includes(r.id)}
              onChange={(e) =>
                setSelected(e.target.checked ? [...ids, r.id] : ids.filter((id) => id !== r.id))
              }
            />{' '}
            {r.name} · {r.registration_number} · {r.county} / {r.constituency} ·{' '}
            {r.zone_id ? label(zones, r.zone_id) : 'No zone'}
          </label>
        ))}
      </div>
      <Button disabled={!ids.length} onClick={() => void apply()}>
        Apply exact rules to {ids.length} selected
      </Button>
      <Task label="Allocate selected manually" disabled={!ids.length} submit={apply}>
        <Choice name="zone" label="Destination zone" options={zones} />
        <Input
          label="Reason for correcting an allocation"
          name="reason"
          required={rows.some((r) => ids.includes(r.id) && r.zone_id != null)}
        />
      </Task>
      <p role="status">{result}</p>
    </details>
  );
}
