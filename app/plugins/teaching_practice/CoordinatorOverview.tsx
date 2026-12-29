'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarDays, Check, Circle, Users } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
import { Card } from '@/app/components/ui/Card';
import { useTPRead } from './useTPRead';
import { tpConfigurationAPI } from './api';
import { oversightAPI } from './supervisionApi';

const date = (value: string) => new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));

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
  const periods = useTPRead(['periods'], tpConfigurationAPI.periods, keys.includes('teaching_practice.programme.manage'));
  const invitations = useTPRead(['invitations'], tpConfigurationAPI.invitations, keys.includes('teaching_practice.staff.invite'));
  const links = useTPRead(['links'], tpConfigurationAPI.links, keys.includes('teaching_practice.links.manage'));
  const selected = periods.data?.find(row => row.id === selectedId) ?? periods.data?.[0];
  const regionPage = useTPRead(['overview-regions', selected?.id], () => oversightAPI.config(selected!.id, 'regions', 0), !!selected && keys.includes('teaching_practice.allocation.manage'));
  const zonePage = useTPRead(['overview-zones', selected?.id], () => oversightAPI.config(selected!.id, 'zones', 0), !!selected && keys.includes('teaching_practice.allocation.manage'));
  const base = `/teaching-practice${selected ? `?period=${selected.id}` : ''}`;
  const go = (path: string) => `${path}?${new URLSearchParams({ ...(selected ? { period: String(selected.id) } : {}), returnTo: base })}`;
  const invited = invitations.data?.some(row => row.status === 'ACCEPTED' || row.status === 'PENDING');
  const regionsReady = !!regionPage.data?.results.length && !!zonePage.data?.results.length;
  const linkReady = selected && links.data?.some(row => row.period_id === selected.id && !row.revoked_at && new Date(row.expires_at).getTime() > viewedAt);
  const steps = [
    { label: 'Create practice period', description: selected ? 'Practice period created.' : 'Create a practice period for your university.', done: !!selected, known: !!periods.data, href: go('/teaching-practice/periods'), allowed: true },
    { label: 'Invite supervising lecturers', description: 'Send an invitation to a supervising lecturer.', done: !!invited, known: !!invitations.data, href: go('/teaching-practice/lecturers'), allowed: keys.includes('teaching_practice.staff.invite') },
    { label: 'Configure regions and zones', description: 'Set up areas for placement and supervision.', done: regionsReady, known: !!regionPage.data && !!zonePage.data, href: go('/teaching-practice/regions'), allowed: keys.includes('teaching_practice.allocation.manage') },
    { label: 'Open student enrollment', description: 'Issue an enrollment link for eligible student teachers.', done: !!linkReady, known: !!links.data, href: go('/teaching-practice/settings'), allowed: keys.includes('teaching_practice.links.manage') },
  ];
  const next = steps.find(step => step.allowed && step.known && !step.done);
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-semibold theme-text">Teaching Practice overview</h1><p className="mt-1 theme-text-muted">{activeOrg?.name ?? 'University workspace'}</p></div>
      <label className="grid gap-1 text-sm font-medium theme-text">Practice period
        <select className="theme-input rounded-lg border px-3 py-2" value={selected?.id ?? ''} onChange={event => { const id = Number(event.target.value); setSelectedId(id); router.replace(`/teaching-practice?period=${id}`); }} disabled={!periods.data?.length}>
          {!selected && <option value="">No practice periods</option>}
          {periods.data?.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </label>
    </header>
    {periods.error && <p role="alert">Practice periods could not be loaded. <button className="underline" onClick={periods.reload}>Retry</button></p>}
    {!periods.data && !periods.error && <p role="status">Loading practice periods…</p>}
    {periods.data && !selected && <Card className="border theme-border"><p>No practice period has been created yet.</p><Link className="theme-link underline" href={go('/teaching-practice/periods')}>Create a practice period</Link></Card>}
    {selected && <Card className="flex flex-wrap items-center gap-4 border theme-border"><CalendarDays className="h-9 w-9 theme-text" aria-hidden="true"/><div className="flex-1"><h2 className="text-xl font-semibold">{selected.name}</h2><p className="theme-text-muted">{date(selected.starts_on)} – {date(selected.ends_on)}</p></div><span className="rounded-full border theme-border px-3 py-1 text-sm">{selected.status.replaceAll('_', ' ')}</span></Card>}
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card className="border theme-border"><h2 className="text-2xl font-semibold">Programme setup</h2><p className="mt-1 theme-text-muted">Manage each part of the programme when you are ready.</p><ol className="mt-6 space-y-5">{steps.filter(step => step.allowed).map(step => <li key={step.label} className="flex gap-4"><span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border theme-border" aria-label={step.done ? 'Complete' : 'Incomplete'}>{step.done ? <Check size={16}/> : <Circle size={16}/>}</span><div className="flex-1"><h3 className="font-semibold">{step.label}</h3><p className="text-sm theme-text-muted">{step.known ? step.description : 'Status unavailable'}</p>{next === step && <p className="mt-1 text-sm font-medium">Recommended next action</p>}</div><Link className="theme-link self-center text-sm underline" href={step.href}>{step.done ? 'View' : 'Continue'}</Link></li>)}</ol></Card>
      <div className="space-y-5"><Card className="border theme-border"><h2 className="text-2xl font-semibold">Enrollment and supervision</h2><div className="mt-5 flex items-start gap-3"><Users aria-hidden="true"/><p className="theme-text-muted">University-wide enrollment and assigned supervisor totals are unavailable from the current API. Open Student teachers for the authorized roster.</p></div>{keys.includes('teaching_practice.roster.view') && <Link className="theme-link mt-4 inline-block underline" href={go('/teaching-practice/students')}>View student teachers</Link>}</Card><Card className="border theme-border"><h2 className="text-2xl font-semibold">Recent activity</h2><p className="mt-4 theme-text-muted">No authorized Teaching Practice activity feed is available.</p></Card></div>
    </div>
  </div>;
}
