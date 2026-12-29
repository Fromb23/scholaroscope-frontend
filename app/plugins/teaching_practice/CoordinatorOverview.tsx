'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CalendarDays, Check, Circle, GraduationCap, Users } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
import { Card } from '@/app/components/ui/Card';
import { Badge } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';
import { useTPRead } from './useTPRead';
import { tpConfigurationAPI } from './api';
import { oversightAPI } from './supervisionApi';

const date = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value + 'T00:00:00Z'));

export default function CoordinatorOverview() {
  const { activeOrg, capabilities } = useAuth();
  const router = useRouter();
  const keys = capabilities.authorization?.permission_keys ?? [];
  const [selectedId, setSelectedId] = useState(0);
  const [viewedAt] = useState(() => Date.now());
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('period'));
    if (Number.isInteger(id) && id > 0) setSelectedId(id);
  }, []);
  const periods = useTPRead(
    ['periods'],
    tpConfigurationAPI.periods,
    keys.includes('teaching_practice.programme.manage'),
  );
  const invitations = useTPRead(
    ['invitations'],
    tpConfigurationAPI.invitations,
    keys.includes('teaching_practice.staff.invite'),
  );
  const links = useTPRead(
    ['links'],
    tpConfigurationAPI.links,
    keys.includes('teaching_practice.links.manage'),
  );
  const selected = periods.data?.find((row) => row.id === selectedId) ?? periods.data?.[0];
  const regionPage = useTPRead(
    ['overview-regions', selected?.id],
    () => oversightAPI.config(selected!.id, 'regions', 0),
    !!selected && keys.includes('teaching_practice.allocation.manage'),
  );
  const zonePage = useTPRead(
    ['overview-zones', selected?.id],
    () => oversightAPI.config(selected!.id, 'zones', 0),
    !!selected && keys.includes('teaching_practice.allocation.manage'),
  );
  const base = '/teaching-practice' + (selected ? '?period=' + selected.id : '');
  const go = (path: string) =>
    path +
    '?' +
    new URLSearchParams({ ...(selected ? { period: String(selected.id) } : {}), returnTo: base });
  const invited = invitations.data?.some(
    (row) => row.status === 'ACCEPTED' || row.status === 'PENDING',
  );
  const regionsReady = !!regionPage.data?.results.length && !!zonePage.data?.results.length;
  const linkReady =
    selected &&
    links.data?.some(
      (row) =>
        row.period_id === selected.id &&
        !row.revoked_at &&
        new Date(row.expires_at).getTime() > viewedAt,
    );
  const steps = [
    {
      label: 'Create practice period',
      description: selected
        ? 'Practice period created.'
        : 'Create a practice period for your university.',
      done: !!selected,
      known: !!periods.data,
      href: go('/teaching-practice/periods'),
      allowed: true,
    },
    {
      label: 'Invite supervising lecturers',
      description: 'Send an invitation to a supervising lecturer.',
      done: !!invited,
      known: !!invitations.data,
      href: go('/teaching-practice/lecturers'),
      allowed: keys.includes('teaching_practice.staff.invite'),
    },
    {
      label: 'Configure regions and zones',
      description: 'Set up areas for placement and supervision.',
      done: regionsReady,
      known: !!regionPage.data && !!zonePage.data,
      href: go('/teaching-practice/regions'),
      allowed: keys.includes('teaching_practice.allocation.manage'),
    },
    {
      label: 'Open student enrollment',
      description: 'Issue an enrollment link for eligible student teachers.',
      done: !!linkReady,
      known: !!links.data,
      href: go('/teaching-practice/settings'),
      allowed: keys.includes('teaching_practice.links.manage'),
    },
  ];
  const available = steps.filter((step) => step.allowed);
  const complete = available.filter((step) => step.known && step.done).length;
  const next = available.find((step) => step.known && !step.done);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold theme-text">Teaching Practice overview</h1>
          <p className="mt-1 theme-text-muted">{activeOrg?.name ?? 'University workspace'}</p>
        </div>
        <label className="grid gap-1 text-sm font-medium theme-text">
          Practice period
          <select
            className="theme-input theme-focus-ring rounded-lg border px-3 py-2"
            value={selected?.id ?? ''}
            onChange={(event) => {
              const id = Number(event.target.value);
              setSelectedId(id);
              router.replace('/teaching-practice?period=' + id);
            }}
            disabled={!periods.data?.length}
          >
            {!selected && <option value="">No practice periods</option>}
            {periods.data?.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      </header>
      {periods.error && (
        <div role="alert" className="theme-warning-surface rounded-lg p-4">
          Practice periods could not be loaded.{' '}
          <Button size="sm" variant="secondary" onClick={periods.reload}>
            Retry
          </Button>
        </div>
      )}
      {!periods.data && !periods.error && <p role="status">Loading practice periods…</p>}
      {periods.data && !selected && (
        <Card className="space-y-4 border theme-border">
          <p>No practice period has been created yet.</p>
          <Link
            className="theme-button-primary theme-focus-ring inline-flex rounded-lg px-4 py-2 text-sm"
            href={go('/teaching-practice/periods')}
          >
            Create a practice period
          </Link>
        </Card>
      )}
      {selected && (
        <Card className="flex flex-wrap items-center gap-4 border theme-border">
          <span className="theme-info-surface rounded-xl p-3">
            <CalendarDays className="h-6 w-6 text-[color:var(--color-info)]" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">{selected.name}</h2>
            <p className="theme-text-muted">
              {date(selected.starts_on)} – {date(selected.ends_on)}
            </p>
          </div>
          <Badge
            variant={
              selected.status === 'OPEN'
                ? 'success'
                : selected.status === 'DRAFT'
                  ? 'warning'
                  : 'default'
            }
          >
            {selected.status.replaceAll('_', ' ')}
          </Badge>
          <span className="text-sm theme-text-muted">
            {complete} of {available.length} setup steps
          </span>
        </Card>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="border theme-border">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-2xl font-semibold">Programme setup</h2>
              <p className="mt-1 theme-text-muted">
                Manage each part of the programme when you are ready.
              </p>
            </div>
            <Badge variant="info">
              {complete} of {available.length} steps
            </Badge>
          </div>
          <ol className="mt-6 space-y-3">
            {available.map((step) => (
              <li
                key={step.label}
                className={[
                  'flex flex-wrap items-center gap-4 rounded-lg border p-4 transition-colors theme-border',
                  step.known && step.done
                    ? 'theme-success-surface'
                    : next === step
                      ? 'theme-info-surface'
                      : 'theme-surface',
                ].join(' ')}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border theme-border"
                  aria-label={!step.known ? 'Unavailable' : step.done ? 'Complete' : 'Pending'}
                >
                  {step.known && step.done ? <Check size={16} /> : <Circle size={16} />}
                </span>
                <div className="min-w-40 flex-1">
                  <h3 className="font-semibold">{step.label}</h3>
                  <p className="text-sm theme-text-muted">
                    {step.known ? step.description : 'Status unavailable'}
                  </p>
                  {next === step && (
                    <Badge variant="info" className="mt-2">
                      Recommended next action
                    </Badge>
                  )}
                </div>
                <Link
                  className={[
                    'theme-focus-ring inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium',
                    next === step ? 'theme-button-primary' : 'theme-button-secondary',
                  ].join(' ')}
                  href={step.href}
                >
                  {step.done ? 'View' : 'Continue'} <ArrowRight size={15} />
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="h-fit border theme-border">
          <h2 className="text-2xl font-semibold">Enrollment & supervision</h2>
          <p className="mt-1 text-sm theme-text-muted">
            Open an authorized roster to manage participants and responsibilities.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {keys.includes('teaching_practice.roster.view') && (
              <Link
                className="theme-surface theme-focus-ring rounded-lg border theme-border p-4 transition-colors"
                href={go('/teaching-practice/students')}
              >
                <Users className="mb-3" size={20} />
                <strong className="block">Student teachers</strong>
                <span className="text-sm theme-text-muted">View authorized roster →</span>
              </Link>
            )}
            {keys.includes('teaching_practice.staff.invite') && (
              <Link
                className="theme-surface theme-focus-ring rounded-lg border theme-border p-4 transition-colors"
                href={go('/teaching-practice/lecturers')}
              >
                <GraduationCap className="mb-3" size={20} />
                <strong className="block">Lecturers</strong>
                <span className="text-sm theme-text-muted">View invitations →</span>
              </Link>
            )}
          </div>
          <p className="theme-warning-surface mt-4 rounded-lg p-3 text-sm">
            University-wide enrollment and assigned supervisor totals are unavailable. Use the
            authorized roster for current records.
          </p>
        </Card>
      </div>
    </div>
  );
}
