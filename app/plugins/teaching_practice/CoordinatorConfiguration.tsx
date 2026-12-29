'use client';

import { useEffect, useState } from 'react';
import SupervisionRoster from './SupervisionRoster';
import { useAuth } from '@/app/context/AuthContext';
import { tpConfigurationAPI, type TPInvitation, type TPLink, type TPPeriod } from './api';
import { resolveErrorMessage, type ApiError } from '@/app/core/types/errors';
import { Button } from '@/app/components/ui/Button';

export default function CoordinatorConfiguration({ section }: { section?: 'periods' | 'lecturers' | 'settings' | 'supervision' }) {
  const { capabilities } = useAuth();
  const keys = capabilities.authorization?.permission_keys ?? [];
  const canProgramme = keys.includes('teaching_practice.programme.manage');
  const canInvite = keys.includes('teaching_practice.staff.invite');
  const canLink = keys.includes('teaching_practice.links.manage');
  const [periods, setPeriods] = useState<TPPeriod[]>([]);
  const [invites, setInvites] = useState<TPInvitation[]>([]);
  const [links, setLinks] = useState<TPLink[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [email, setEmail] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [days, setDays] = useState(14);
  const [issuedUrl, setIssuedUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const reads: Promise<unknown>[] = [];
    if (canProgramme || canLink) reads.push(tpConfigurationAPI.periods().then((rows) => { if (active) setPeriods(rows); }));
    if (canInvite) reads.push(tpConfigurationAPI.invitations().then((rows) => { if (active) setInvites(rows); }));
    if (canLink) reads.push(tpConfigurationAPI.links().then((rows) => { if (active) setLinks(rows); }));
    Promise.all(reads).catch(() => { if (active) setError('Configuration could not be loaded.'); });
    return () => { active = false; };
  }, [canProgramme, canInvite, canLink]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError('');
    try { await action(); } catch (cause) { setError(resolveErrorMessage(cause as ApiError, 'The request could not be completed. Check your details or try again.')); }
    finally { setBusy(false); }
  }

  return <div className="space-y-6">
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {canProgramme && (!section || section === 'periods') && <section className="theme-card rounded-lg border p-6 space-y-4">
      <h2 className="text-xl font-semibold">Teaching Practice periods</h2>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void run(async () => {
        const period = await tpConfigurationAPI.createPeriod({ name, code, starts_on: startsOn, ends_on: endsOn });
        setPeriods((rows) => [period, ...rows]); setName(''); setCode('');
      }); }}>
        <label className="grid gap-1 text-sm font-medium">Period name<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Period name" className="theme-input rounded border p-2" /></label>
        <label className="grid gap-1 text-sm font-medium">Unique period code<input required value={code} onChange={(event) => setCode(event.target.value)} placeholder="Unique code" className="theme-input rounded border p-2" /></label>
        <label className="grid gap-1 text-sm font-medium">Period start date<input required type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} className="theme-input rounded border p-2" /></label>
        <label className="grid gap-1 text-sm font-medium">Period end date<input required type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} className="theme-input rounded border p-2" /></label>
        <Button disabled={busy}>Create period</Button>
      </form>
      {periods.map((period) => <div key={period.id} className="flex flex-wrap items-center gap-3 border-t pt-3">
        <span>{period.name} ({period.code}) · {period.status} · {period.starts_on} to {period.ends_on}</span>
        {period.status === 'DRAFT' && <button disabled={busy} onClick={() => void run(async () => {
          const updated = await tpConfigurationAPI.updatePeriod(period.id, { status: 'OPEN' });
          setPeriods((rows) => rows.map((row) => row.id === period.id ? updated : row));
        })}>Open</button>}
        {period.status === 'OPEN' && <>
          {!period.configuration_ready && <button disabled={busy} onClick={() => void run(async () => {
            const updated = await tpConfigurationAPI.updatePeriod(period.id, { configuration_ready: true });
            setPeriods((rows) => rows.map((row) => row.id === period.id ? updated : row));
          })}>Confirm configuration</button>}
          <button disabled={busy} onClick={() => void run(async () => {
            const updated = await tpConfigurationAPI.updatePeriod(period.id, { status: 'CLOSED' });
            setPeriods((rows) => rows.map((row) => row.id === period.id ? updated : row));
          })}>Close</button>
        </>}
      </div>)}
    </section>}
    {keys.includes('teaching_practice.roster.view') && (!section || section === 'supervision') && <SupervisionRoster periods={periods}/>}
    {canInvite && (!section || section === 'lecturers') && <section className="theme-card rounded-lg border p-6 space-y-4">
      <h2 className="text-xl font-semibold">Lecturer invitations</h2>
      <form onSubmit={(event) => { event.preventDefault(); void run(async () => {
        await tpConfigurationAPI.invite(email); setInvites(await tpConfigurationAPI.invitations()); setEmail('');
      }); }} className="flex gap-2">
        <label className="grid gap-1 text-sm font-medium">Lecturer institutional email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="theme-input rounded border p-2" placeholder="Institutional email" /></label>
        <Button disabled={busy}>Invite</Button>
      </form>
      {invites.map((invite) => <p key={invite.id}>{invite.email} · {invite.status} · expires {invite.expires_at}
        {invite.status === 'PENDING' && <button disabled={busy} className="ml-3 underline" onClick={() => void run(async () => {
          await tpConfigurationAPI.revokeInvitation(invite.id); setInvites(await tpConfigurationAPI.invitations());
        })}>Revoke</button>}
      </p>)}
    </section>}
    {canLink && (!section || section === 'settings') && <section className="theme-card rounded-lg border p-6 space-y-4">
      <h2 className="text-xl font-semibold">Student enrollment links</h2>
      <form onSubmit={(event) => { event.preventDefault(); void run(async () => {
        const issued = await tpConfigurationAPI.issueLink(Number(periodId), days);
        setIssuedUrl(issued.enrollment_url); setLinks(await tpConfigurationAPI.links());
      }); }} className="flex flex-wrap gap-2">
        <label className="grid gap-1 text-sm font-medium">Eligible period<select required value={periodId} onChange={(event) => setPeriodId(event.target.value)} className="theme-input rounded border p-2">
          <option value="">Select an open period</option>
          {periods.filter((period) => period.status === 'OPEN').map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm font-medium">Validity in days<input type="number" min={1} max={30} value={days} onChange={(event) => setDays(Number(event.target.value))} className="theme-input w-24 rounded border p-2" /></label>
        <Button disabled={busy}>Generate link</Button>
      </form>
      {issuedUrl && <div><p>Copy this link now. It cannot be retrieved later.</p><button onClick={() => void navigator.clipboard.writeText(issuedUrl)} className="underline">Copy link</button></div>}
      {links.map((link) => <p key={link.id}>Link {link.id} · Period {link.period_id} · expires {link.expires_at} · {link.revoked_at ? 'Revoked' : 'Active'}
        {!link.revoked_at && <button disabled={busy} className="ml-3 underline" onClick={() => {
          const reason = window.prompt('Reason for revocation');
          if (reason?.trim()) void run(async () => { await tpConfigurationAPI.revokeLink(link.id, reason.trim()); setLinks(await tpConfigurationAPI.links()); });
        }}>Revoke</button>}
      </p>)}
    </section>}
  </div>;
}
