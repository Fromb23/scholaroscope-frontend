import { useState } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Input } from '@/app/components/ui/Input';
import { Card } from '@/app/components/ui/Card';
import { Badge } from '@/app/components/ui/Badge';
import { DataTable, type Column } from '@/app/components/ui/Table';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { Choice, Task, number, value } from './TPControls';
import { Backfill, Geography, Policy, Responsibilities } from './Allocation';
import { useTPRead } from './useTPRead';
import { ProfessionalRecords } from './ProfessionalRecords';
import { useAllocation, useConfig, useDiscovery, useTPPermissions } from './useSupervision';
import { oversightAPI, type Filters, type RosterRow } from './supervisionApi';
import type { TPPeriod } from './api';

function Retained({ period, enrollment }: { period: number; enrollment: number }) {
  const history = useDiscovery('history', { period_id: period, enrollment_id: enrollment });
  const [id, setId] = useState(0);
  return (
    <>
      <Choice
        name="placement"
        label="Institutional records by placement"
        options={history.rows.map((row) => ({
          value: row.id,
          label: [
            row.school_name_snapshot,
            row.status,
            new Date(row.starts_at).toLocaleString(),
          ].join(' · '),
        }))}
        onChange={(v) => setId(Number(v))}
      />
      {history.more}
      {history.rows.some((r) => r.id === id) && (
        <ProfessionalRecords
          key={id}
          target={{ period, enrollment, placement: id, view: 'history' }}
        />
      )}
    </>
  );
}
type Option = { value: number; label: string };
function Roster({
  rows,
  zones,
  regions,
  period,
  coordinator,
}: {
  rows: RosterRow[];
  zones: Option[];
  regions: Option[];
  period: number;
  coordinator: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const current = rows.find((r) => r.id === selected);
  const rights = useTPPermissions();
  const display = (items: Option[], id: number | null) =>
    id ? (items.find((o) => o.value === id)?.label ?? 'Reference ' + id) : 'Unallocated';
  const identity = (r: RosterRow) => (
    <>
      <strong className="block theme-text">{r.name}</strong>
      <p>
        {r.registration_number} · {r.campus}
      </p>
      <p className="text-sm theme-text-muted">
        {r.teaching_subjects.join(' / ') || 'Teaching subjects unavailable'}
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Badge variant={r.placement_id ? 'info' : 'warning'}>
          {r.placement_readiness.replaceAll('_', ' ')}
        </Badge>
        <Badge variant={r.assigned ? 'success' : 'default'}>
          {r.assigned ? 'Supervisor assigned' : 'No supervisor'}
        </Badge>
      </div>
    </>
  );
  const location = (r: RosterRow) => (
    <>
      <p>
        {r.school ?? 'No placement'} · {r.county || '—'} / {r.constituency || '—'}
      </p>
      <p>
        {display(regions, r.region_id)} · {display(zones, r.zone_id)}
      </p>
      <p>
        {r.enrollment_status} · {r.placement_readiness.replaceAll('_', ' ')}
      </p>
    </>
  );
  const progress = (r: RosterRow) => (
    <>
      <p>
        {r.assigned ? 'Assigned' : 'No supervisor'} · {r.supervision_status}
      </p>
      <p>
        {r.completed_visits} observations · {r.finalized_evaluation_revisions} finalized revisions ·{' '}
        {r.portfolio_submitted ? 'Portfolio submitted' : 'Portfolio pending'}
      </p>
    </>
  );
  const action = (r: RosterRow) =>
    (coordinator ? rights.history : !!r.placement_id) && (
      <Button size="sm" variant="secondary" onClick={() => setSelected(r.id)}>
        View student teacher
      </Button>
    );
  const columns: Column<RosterRow>[] = [
    { key: 'name', header: 'Student teacher', render: identity },
    { key: 'school', header: 'Placement and area', render: location },
    { key: 'supervision_status', header: 'Progress', render: progress },
    { key: 'records', header: 'Actions', render: action },
  ];
  return (
    <>
      <div className="hidden lg:block">
        <DataTable data={rows} columns={columns} enableSearch={false} enableSort={false} />
      </div>
      <div className="space-y-2 lg:hidden">
        {rows.map((r) => (
          <Card key={r.id} className="space-y-2 border text-sm">
            {identity(r)}
            {location(r)}
            {progress(r)}
            {action(r)}
          </Card>
        ))}
      </div>
      {current && (
        <div className="space-y-3 border-t pt-4" key={selected}>
          <h3 className="text-lg font-semibold">
            {current.name} · {current.registration_number}
          </h3>
          {coordinator
            ? rights.history && <Retained period={period} enrollment={selected} />
            : current.placement_id && (
                <ProfessionalRecords
                  key={current.placement_id}
                  target={{
                    period,
                    enrollment: selected,
                    placement: current.placement_id,
                    view: 'assigned',
                  }}
                />
              )}
        </div>
      )}
    </>
  );
}

function PeriodRoster({
  period,
  coordinator,
  historical,
  initialTab = 'Roster',
}: {
  period: number;
  coordinator: boolean;
  historical: boolean;
  initialTab?: string;
}) {
  const rights = useTPPermissions();
  const manage = coordinator && rights.allocate && !historical;
  const [filters, setFilters] = useState<Filters>({ historical });
  const [cursor, setCursor] = useState<number[]>([0]);
  const [tab, setTab] = useState(initialTab);
  const after = cursor.at(-1) ?? 0;
  const page = useTPRead(
    ['roster', period, filters, after],
    () => oversightAPI.roster(period, filters, after),
    historical ? rights.history : rights.roster,
  );
  const rows = page.data?.results ?? [];
  const regionPage = useConfig(period, 'regions', manage);
  const zonePage = useConfig(period, 'zones', manage);
  const areas = useDiscovery(
    historical ? 'history_areas' : 'areas',
    { period_id: period },
    historical || !coordinator,
  );
  const regions = manage
    ? regionPage.rows.map((r) => ({ value: r.id, label: r.name + ' · ' + r.code }))
    : Array.from(
        new Map(areas.rows.map((z) => [z.region_id, z.region__name])),
        ([value, label]) => ({ value, label }),
      );
  const zones = manage
    ? zonePage.rows.map((z) => ({
        value: z.id,
        label:
          z.name +
          ' · ' +
          z.code +
          ' / ' +
          (regions.find((r) => r.value === z.region_id)?.label ?? z.region_id),
      }))
    : areas.rows.map((z) => ({ value: z.id, label: z.name }));
  const write = useAllocation(period, manage);
  const props = {
    period,
    rows,
    regions,
    zones,
    zoneRelations: zonePage.rows.map((zone) => ({ value: zone.id, regionId: zone.region_id })),
    send: write.send,
  };
  const identity = JSON.stringify([period, filters, after]);
  return (
    <div className="space-y-4">
      {manage && (
        <>
          <div className="flex flex-wrap gap-2">
            {['Roster', 'Areas and rules', 'Supervisors', 'Evaluation policy'].map((name) => (
              <Button
                key={name}
                size="sm"
                variant={tab === name ? 'primary' : 'secondary'}
                onClick={() => setTab(name)}
              >
                {name}
              </Button>
            ))}
          </div>
          {write.status}
        </>
      )}
      {regionPage.more}
      {zonePage.more}
      {areas.more}
      {manage && tab !== 'Roster' ? (
        <fieldset disabled={write.disabled} className="space-y-3">
          {tab === 'Areas and rules' ? (
            <Geography {...props} />
          ) : tab === 'Supervisors' ? (
            <Responsibilities {...props} />
          ) : (
            <Policy period={period} send={write.send} />
          )}
        </fieldset>
      ) : (
        <>
          <Task
            label="Search roster"
            submit={(f) => {
              setFilters({
                historical,
                search: value(f, 'search'),
                region_id: number(f, 'region') || undefined,
                zone_id: number(f, 'zone') || undefined,
                unassigned: f.has('unassigned'),
              });
              setCursor([0]);
            }}
          >
            <Input
              name="search"
              label="Name, registration number or campus"
              maxLength={100}
              optional
              defaultValue={filters.search}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              {!!regions.length && (
                <Choice
                  name="region"
                  label="Region"
                  options={regions}
                  optional
                  initial={filters.region_id}
                />
              )}
              {!!zones.length && (
                <Choice
                  name="zone"
                  label="Zone"
                  options={zones}
                  optional
                  initial={filters.zone_id}
                />
              )}
            </div>
            {coordinator && (
              <label>
                <input type="checkbox" name="unassigned" defaultChecked={filters.unassigned} />{' '}
                Without an assigned supervisor
              </label>
            )}
          </Task>
          <Button variant="secondary" onClick={page.reload}>
            Refresh roster
          </Button>
          {page.error ? (
            <AppErrorBanner error={page.error} onAction={page.reload} />
          ) : !page.data ? (
            <p role="status">Loading student teachers…</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p>
                  Page {cursor.length} · {rows.length} student teachers ·{' '}
                  {rows.filter((r) => !r.zone_id).length} without a zone
                </p>
                {after > 0 && (
                  <Button variant="secondary" onClick={() => setCursor(cursor.slice(0, -1))}>
                    Previous page
                  </Button>
                )}
                {page.data.next_after && (
                  <Button
                    variant="secondary"
                    onClick={() => setCursor([...cursor, page.data!.next_after!])}
                  >
                    Next page
                  </Button>
                )}
              </div>
              {!rows.length ? (
                <p>No student teachers match this selection.</p>
              ) : (
                <>
                  {manage && (
                    <fieldset disabled={write.disabled}>
                      <Backfill key={identity} rows={rows} zones={zones} send={write.send} />
                    </fieldset>
                  )}
                  <Roster
                    key={identity}
                    rows={rows}
                    regions={regions}
                    zones={zones}
                    period={period}
                    coordinator={coordinator}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function SupervisionRoster({
  periods,
  initialTab = 'Roster',
}: {
  periods: TPPeriod[];
  initialTab?: string;
}) {
  const rights = useTPPermissions();
  const coordinator = rights.allocate || rights.history;
  const assigned = useDiscovery('periods', {}, !coordinator && rights.roster);
  const choices = coordinator ? periods : assigned.rows;
  const [id, setId] = useState(() =>
    typeof window === 'undefined'
      ? 0
      : Number(new URLSearchParams(window.location.search).get('period')) || 0,
  );
  const [history, setHistory] = useState(false);
  const selected = choices.find((p) => p.id === id);
  const historical =
    rights.history && (history || !['ACTIVE', 'OPEN'].includes(selected?.status ?? ''));
  return (
    <Card className="space-y-4 border">
      <h2 className="text-xl font-semibold">
        {coordinator ? 'University supervision' : 'My supervision roster'}
      </h2>
      <Choice
        name="period"
        label="Practice period"
        initial={selected?.id ?? ''}
        options={choices.map((p) => ({
          value: p.id,
          label: p.name + ' · ' + p.code + ' · ' + p.status,
        }))}
        onChange={(v) => {
          setId(Number(v));
          setHistory(false);
        }}
      />
      {assigned.more}
      {!coordinator && assigned.complete && !choices.length && (
        <p>No current supervision assignments.</p>
      )}
      {rights.history && selected && (
        <label>
          <input
            type="checkbox"
            checked={historical}
            disabled={!['OPEN', 'ACTIVE'].includes(selected.status)}
            onChange={(e) => setHistory(e.target.checked)}
          />{' '}
          Institutional history
        </label>
      )}
      {selected && (
        <PeriodRoster
          key={id + ':' + historical}
          period={id}
          coordinator={coordinator}
          historical={historical}
          initialTab={initialTab}
        />
      )}
    </Card>
  );
}
