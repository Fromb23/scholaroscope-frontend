import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, RefreshCw, UsersRound } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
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
      <p className="text-sm theme-text-muted">
        {r.registration_number || 'Registration unavailable'}
      </p>
    </>
  );
  const campus = (r: RosterRow) => (
    <>
      <p>{r.campus || 'Campus unavailable'}</p>
      <p className="text-sm theme-text-muted">
        {r.teaching_subjects.join(' / ') || 'Teaching subjects unavailable'}
      </p>
    </>
  );
  const location = (r: RosterRow) => (
    <>
      <p>{r.school ?? 'No placement school'}</p>
      <p className="text-sm theme-text-muted">
        {r.county || 'County unavailable'} / {r.constituency || 'Constituency unavailable'}
      </p>
    </>
  );
  const area = (r: RosterRow) => (
    <>
      <p>{display(regions, r.region_id)}</p>
      <p className="text-sm theme-text-muted">{display(zones, r.zone_id)}</p>
    </>
  );
  const progress = (r: RosterRow) => (
    <>
      <Badge variant={r.assigned ? 'success' : 'warning'}>
        {r.assigned ? 'Supervisor assigned' : 'No supervisor'}
      </Badge>
      <p className="mt-1 text-sm theme-text-muted">
        {r.supervision_status?.replaceAll('_', ' ') || 'No observations'} ·{' '}
        {r.completed_visits ?? 0} observations
      </p>
    </>
  );
  const status = (r: RosterRow) => (
    <div className="flex flex-wrap gap-1">
      <Badge variant={r.enrollment_status === 'ACTIVE' ? 'success' : 'default'}>
        {r.enrollment_status || 'Enrollment unavailable'}
      </Badge>
      <Badge variant={r.placement_id ? 'info' : 'warning'}>
        {r.placement_readiness?.replaceAll('_', ' ') || 'Placement unavailable'}
      </Badge>
    </div>
  );
  const action = (r: RosterRow) =>
    (coordinator ? rights.history : !!r.placement_id) && (
      <Button size="sm" variant="secondary" onClick={() => setSelected(r.id)}>
        View student teacher
      </Button>
    );
  const columns: Column<RosterRow>[] = [
    { key: 'name', header: 'Student teacher', render: identity },
    { key: 'campus', header: 'Campus and subjects', render: campus },
    { key: 'school', header: 'Placement', render: location },
    { key: 'zone', header: 'Region and zone', render: area },
    { key: 'supervision_status', header: 'Supervision', render: progress },
    { key: 'enrollment_status', header: 'Status', render: status },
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
            {campus(r)}
            {location(r)}
            {area(r)}
            {progress(r)}
            {status(r)}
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
  settingsHref,
  canManageLinks,
}: {
  period: number;
  coordinator: boolean;
  historical: boolean;
  initialTab?: string;
  settingsHref: string;
  canManageLinks: boolean;
}) {
  const rights = useTPPermissions();
  const manage = coordinator && rights.allocate && !historical;
  const [filters, setFilters] = useState<Filters>({ historical });
  const [cursor, setCursor] = useState<number[]>([0]);
  const [tab, setTab] = useState(initialTab);
  useEffect(() => setTab(initialTab), [initialTab]);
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
  const hasFilters = !!(
    filters.search ||
    filters.region_id ||
    filters.zone_id ||
    filters.unassigned
  );
  const clearFilters = () => {
    setFilters({ historical });
    setCursor([0]);
  };
  const tabHref = (name: string) =>
    `/teaching-practice/${name === 'Roster' ? 'students' : 'regions'}?period=${period}&returnTo=${encodeURIComponent(`/teaching-practice?period=${period}`)}`;
  return (
    <div className="space-y-4">
      {historical && (
        <div className="theme-info-surface rounded-lg px-3 py-2 text-sm" role="status">
          Historical institutional records are read only.
        </div>
      )}
      {manage && (
        <>
          <nav
            aria-label="Supervision management"
            className="flex flex-wrap gap-1 border-b theme-border"
          >
            {['Roster', 'Areas and rules', 'Supervisors', 'Evaluation policy'].map((name) =>
              name === 'Roster' || name === 'Areas and rules' ? (
                <Link
                  key={name}
                  href={tabHref(name)}
                  aria-current={tab === name ? 'page' : undefined}
                  className={`theme-focus-ring px-3 py-2 text-sm font-medium border-b-2 ${tab === name ? 'border-[color:var(--color-primary)] theme-link' : 'border-transparent theme-text-muted hover:underline'}`}
                >
                  {name}
                </Link>
              ) : (
                <button
                  key={name}
                  type="button"
                  onClick={() => setTab(name)}
                  aria-current={tab === name ? 'page' : undefined}
                  className={`theme-focus-ring px-3 py-2 text-sm font-medium border-b-2 ${tab === name ? 'border-[color:var(--color-primary)] theme-link' : 'border-transparent theme-text-muted hover:underline'}`}
                >
                  {name}
                </button>
              ),
            )}
          </nav>
          {tab !== 'Areas and rules' && write.status}
        </>
      )}
      {regionPage.more}
      {zonePage.more}
      {areas.more}
      {manage && tab !== 'Roster' ? (
        <div className="space-y-3">
          {tab === 'Areas and rules' ? (
            <Geography {...props} status={write.status} disabled={write.disabled} />
          ) : tab === 'Supervisors' ? (
            <fieldset disabled={write.disabled}>
              <Responsibilities {...props} />
            </fieldset>
          ) : (
            <fieldset disabled={write.disabled}>
              <Policy period={period} send={write.send} />
            </fieldset>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-lg border theme-border p-3 sm:p-4 space-y-3">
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
                placeholder="Search by name, registration number or campus"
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
              {manage && (
                <label>
                  <input type="checkbox" name="unassigned" defaultChecked={filters.unassigned} />{' '}
                  Without an assigned supervisor
                </label>
              )}
            </Task>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={page.reload}>
                <RefreshCw size={16} /> Refresh roster
              </Button>
              {hasFilters && (
                <Button variant="ghost" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          </div>
          {page.error ? (
            <AppErrorBanner error={page.error} onAction={page.reload} />
          ) : !page.data ? (
            <p role="status">Loading student teachers…</p>
          ) : (
            <>
              <div className="theme-surface-muted rounded-lg border theme-border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-sm theme-text-muted">
                <p>
                  Showing {rows.length} student teachers on page {cursor.length} ·{' '}
                  {rows.filter((r) => !r.zone_id).length} without a zone on this page
                </p>
                <div className="flex gap-2">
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
              </div>
              {!rows.length ? (
                <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border theme-border p-6 text-center">
                  <div className="theme-info-surface rounded-full p-4">
                    <UsersRound size={34} aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold">
                    {hasFilters
                      ? 'No student teachers match these filters'
                      : coordinator
                        ? 'No student teachers enrolled yet'
                        : 'No student teachers in your supervision scope'}
                  </h3>
                  <p className="max-w-lg text-sm theme-text-muted">
                    {hasFilters
                      ? 'Try another name, region, zone or assignment filter.'
                      : coordinator
                        ? 'Student teachers will appear here after they enroll in this practice period.'
                        : 'Your current assignments do not include any visible student teachers.'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {hasFilters && (
                      <Button variant="secondary" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    )}
                    <Button variant="secondary" onClick={page.reload}>
                      <RefreshCw size={16} /> Refresh roster
                    </Button>
                    {canManageLinks && (
                      <Link
                        href={settingsHref}
                        className="theme-button-primary inline-flex items-center rounded-lg px-4 py-2 text-sm"
                      >
                        <ClipboardList size={16} className="mr-2" /> Get enrollment link
                      </Link>
                    )}
                  </div>
                </div>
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
  section = 'students',
  back = '/teaching-practice',
}: {
  periods: TPPeriod[];
  initialTab?: string;
  section?: string;
  back?: string;
}) {
  const rights = useTPPermissions();
  const { capabilities } = useAuth();
  const canManageLinks = (capabilities.authorization?.permission_keys ?? []).includes(
    'teaching_practice.links.manage',
  );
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
  const settingsHref = `/teaching-practice/settings?${new URLSearchParams({ period: String(id), returnTo: `/teaching-practice?period=${id}` })}`;
  const historical =
    rights.history && (history || !['ACTIVE', 'OPEN'].includes(selected?.status ?? ''));
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <Link href={back} className="theme-link text-sm">
            ← Teaching Practice overview
          </Link>
          <h1 className="text-3xl font-semibold">
            {section === 'regions'
              ? 'Regions & zones'
              : section === 'supervision'
                ? 'Supervision'
                : 'Student teachers'}
          </h1>
          <p className="theme-text-muted text-sm">
            {section === 'regions'
              ? 'Configure placement regions, zones and exact allocation rules.'
              : 'Review student teacher placements, zone assignments and supervision.'}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56">
            <Choice
              name="period"
              label="Practice period"
              initial={selected?.id ?? ''}
              options={choices.map((p) => ({
                value: p.id,
                label: p.name + ' · ' + p.code,
              }))}
              onChange={(v) => {
                setId(Number(v));
                setHistory(false);
              }}
            />
          </div>
          {selected && (
            <Badge variant={['ACTIVE', 'OPEN'].includes(selected.status) ? 'success' : 'default'}>
              {selected.status}
            </Badge>
          )}
          {rights.history && selected && (
            <label className="flex items-center gap-2 text-sm pb-2">
              <input
                type="checkbox"
                checked={historical}
                disabled={!['OPEN', 'ACTIVE'].includes(selected.status)}
                onChange={(e) => setHistory(e.target.checked)}
              />
              Institutional history
            </label>
          )}
        </div>
      </div>
      {assigned.more}
      {!coordinator && assigned.complete && !choices.length && (
        <p>No current supervision assignments.</p>
      )}
      {selected && (
        <p className="text-sm theme-text-muted">
          {selected.name} · {selected.code}
        </p>
      )}
      {selected && (
        <Card className="border p-0 sm:p-0">
          <div className="p-4">
            <PeriodRoster
              key={id + ':' + historical}
              period={id}
              coordinator={coordinator}
              historical={historical}
              initialTab={initialTab}
              settingsHref={settingsHref}
              canManageLinks={canManageLinks}
            />
          </div>
        </Card>
      )}
    </div>
  );
}
