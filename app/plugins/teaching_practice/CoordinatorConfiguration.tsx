'use client';

import { useEffect, useRef, useState } from 'react';
import { Clipboard, Link2, Plus } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
import { Button } from '@/app/components/ui/Button';
import { Card } from '@/app/components/ui/Card';
import { Badge } from '@/app/components/ui/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/app/components/ui/Table';
import { ResponsiveActionSheet } from '@/app/components/ui/actions/ResponsiveActionSheet';
import { resolveErrorMessage, type ApiError } from '@/app/core/types/errors';
import { tpConfigurationAPI, type TPInvitation, type TPLink, type TPPeriod } from './api';
import SupervisionRoster from './SupervisionRoster';
import { useConfig, useDiscovery } from './useSupervision';

type Section = 'periods' | 'lecturers' | 'settings' | 'supervision';
type Dialog = 'create' | 'invite' | 'close' | 'revoke-invite' | 'revoke-link' | null;
const date = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(value + 'T00:00:00Z'),
  );
const dateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
const inputClass = 'theme-input theme-focus-ring w-full rounded-lg border px-3 py-2';

function LecturerDirectory({ periods }: { periods: TPPeriod[] }) {
  const [periodId, setPeriodId] = useState(0);
  const selected = periods.some((row) => row.id === periodId) ? periodId : (periods[0]?.id ?? 0);
  const lecturers = useDiscovery('lecturers', { period_id: selected }, !!selected);
  const assignments = useConfig(selected, 'assignments', !!selected);
  return (
    <div className="space-y-3 border-t theme-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Admitted supervising lecturers</h3>
          <p className="text-sm theme-text-muted">
            Current records and responsibilities for the selected period.
          </p>
        </div>
        <label className="grid gap-1 text-sm">
          Practice period
          <select
            className={inputClass}
            value={selected}
            onChange={(event) => setPeriodId(Number(event.target.value))}
          >
            {periods.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!periods.length ? (
        <p className="text-sm theme-text-muted">Create a practice period to view its lecturers.</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Supervision responsibility</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lecturers.rows.map((lecturer) => {
                const current = assignments.rows.filter(
                  (row) => row.supervisor_id === lecturer.id && !row.revoked_at && !row.ends_at,
                );
                return (
                  <TableRow key={lecturer.id}>
                    <TableCell>{lecturer.display_name_snapshot}</TableCell>
                    <TableCell>
                      {current.length
                        ? current.map((row) => row.scope.replaceAll('_', ' ')).join(', ')
                        : assignments.complete
                          ? 'No current assignment'
                          : 'Load remaining assignments to confirm'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {lecturers.complete && !lecturers.rows.length && (
            <p className="text-sm theme-text-muted">
              No admitted supervising lecturers in this period.
            </p>
          )}
          {lecturers.more}
          {assignments.more}
        </>
      )}
    </div>
  );
}

export default function CoordinatorConfiguration({ section }: { section?: Section }) {
  const { capabilities } = useAuth();
  const keys = capabilities.authorization?.permission_keys ?? [];
  const canProgramme = keys.includes('teaching_practice.programme.manage');
  const canInvite = keys.includes('teaching_practice.staff.invite');
  const canLink = keys.includes('teaching_practice.links.manage');
  const showPeriods = (!section || section === 'periods') && canProgramme;
  const showInvites = (!section || section === 'lecturers') && canInvite;
  const showLinks = (!section || section === 'settings') && canLink;
  const [periods, setPeriods] = useState<TPPeriod[]>([]);
  const [invites, setInvites] = useState<TPInvitation[]>([]);
  const [links, setLinks] = useState<TPLink[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [target, setTarget] = useState(0);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [email, setEmail] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [days, setDays] = useState(14);
  const [reason, setReason] = useState('');
  const [issuedUrl, setIssuedUrl] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewedAt] = useState(() => Date.now());
  const running = useRef(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setLoadError(false);
    const reads: Promise<unknown>[] = [];
    if (showPeriods || showLinks || (showInvites && canProgramme))
      reads.push(
        tpConfigurationAPI.periods().then((rows) => {
          if (active) setPeriods(rows);
        }),
      );
    if (showInvites)
      reads.push(
        tpConfigurationAPI.invitations().then((rows) => {
          if (active) setInvites(rows);
        }),
      );
    if (showLinks)
      reads.push(
        tpConfigurationAPI.links().then((rows) => {
          if (active) setLinks(rows);
        }),
      );
    Promise.all(reads)
      .then(() => {
        if (active) setLoaded(true);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [showPeriods, showInvites, showLinks, canProgramme, reload]);

  async function run(action: () => Promise<void>, success: string, close = false) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(success);
      if (close) setDialog(null);
    } catch (cause) {
      setError(
        resolveErrorMessage(
          cause as ApiError,
          'The request could not be completed. Check the details and try again.',
        ),
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const confirm = (kind: Dialog, id: number) => {
    setTarget(id);
    setReason('');
    setError('');
    setDialog(kind);
  };
  const closeDialog = () => {
    if (!busy) {
      setDialog(null);
      setError('');
    }
  };
  const periodName = (id: number) => periods.find((row) => row.id === id)?.name ?? 'Period ' + id;
  const openPeriods = periods.filter((row) => row.status === 'OPEN');
  const now = viewedAt;

  return (
    <div className="space-y-5">
      {loadError && (
        <div role="alert" className="theme-warning-surface rounded-lg p-4">
          Configuration could not be loaded.{' '}
          <Button size="sm" variant="secondary" onClick={() => setReload((value) => value + 1)}>
            Retry
          </Button>
        </div>
      )}
      {!loaded && !loadError && (
        <p role="status" className="theme-text-muted">
          Loading Teaching Practice configuration…
        </p>
      )}
      {notice && !dialog && (
        <p role="status" className="theme-success-surface rounded-lg p-3 text-sm">
          {notice}
        </p>
      )}
      {error && !dialog && (
        <p role="alert" className="theme-danger-surface rounded-lg p-3 text-sm">
          {error}
        </p>
      )}

      {showPeriods && loaded && (
        <Card className="space-y-5 border theme-border">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Practice periods</h2>
              <p className="mt-1 text-sm theme-text-muted">
                Manage dates, readiness and the period lifecycle.
              </p>
            </div>
            <Button onClick={() => setDialog('create')}>
              <Plus size={16} /> Create practice period
            </Button>
          </div>
          {!periods.length ? (
            <p className="theme-surface-muted rounded-lg p-6 text-center theme-text-muted">
              No practice periods yet. Create the first period to begin setup.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>End</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Configuration</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((period) => (
                  <TableRow key={period.id}>
                    <TableCell>
                      <span className="font-medium">{period.name}</span>
                    </TableCell>
                    <TableCell>{period.code}</TableCell>
                    <TableCell>{date(period.starts_on)}</TableCell>
                    <TableCell>{date(period.ends_on)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          period.status === 'OPEN'
                            ? 'success'
                            : period.status === 'CLOSED'
                              ? 'default'
                              : 'warning'
                        }
                      >
                        {period.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={period.configuration_ready ? 'success' : 'warning'}>
                        {period.configuration_ready ? 'Ready' : 'Pending'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {period.status === 'DRAFT' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              void run(async () => {
                                const updated = await tpConfigurationAPI.updatePeriod(period.id, {
                                  status: 'OPEN',
                                });
                                setPeriods((rows) =>
                                  rows.map((row) => (row.id === period.id ? updated : row)),
                                );
                              }, period.name + ' is open.')
                            }
                          >
                            Open period
                          </Button>
                        )}
                        {period.status === 'OPEN' && (
                          <>
                            {!period.configuration_ready && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={busy}
                                onClick={() =>
                                  void run(async () => {
                                    const updated = await tpConfigurationAPI.updatePeriod(
                                      period.id,
                                      { configuration_ready: true },
                                    );
                                    setPeriods((rows) =>
                                      rows.map((row) => (row.id === period.id ? updated : row)),
                                    );
                                  }, 'Configuration confirmed.')
                                }
                              >
                                Confirm readiness
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() => confirm('close', period.id)}
                            >
                              Close period
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}

      {keys.includes('teaching_practice.roster.view') &&
        (!section || section === 'supervision') && <SupervisionRoster periods={periods} />}

      {showInvites && loaded && (
        <Card className="space-y-5 border theme-border">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Lecturers</h2>
              <p className="mt-1 text-sm theme-text-muted">
                Invite lecturers using their institutional email.
              </p>
            </div>
            <Button onClick={() => setDialog('invite')}>
              <Plus size={16} /> Invite lecturer
            </Button>
          </div>
          {!invites.length ? (
            <p className="theme-surface-muted rounded-lg p-6 text-center theme-text-muted">
              No lecturer invitations yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Institutional email</TableHead>
                  <TableHead>Invitation status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((invite) => (
                  <TableRow key={invite.id}>
                    <TableCell>{invite.email}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          invite.status === 'ACCEPTED'
                            ? 'success'
                            : invite.status === 'PENDING'
                              ? 'warning'
                              : 'default'
                        }
                      >
                        {invite.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{dateTime(invite.expires_at)}</TableCell>
                    <TableCell>
                      {invite.status === 'PENDING' && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busy}
                          onClick={() => confirm('revoke-invite', invite.id)}
                        >
                          Revoke invitation
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="text-xs theme-text-muted">
            Lecturer names and supervision assignments appear in scoped supervision records when
            available. This list contains invitation records only.
          </p>
          {keys.includes('teaching_practice.allocation.manage') && (
            <LecturerDirectory periods={periods} />
          )}
        </Card>
      )}

      {showLinks && loaded && (
        <Card className="space-y-5 border theme-border">
          <div>
            <h2 className="text-xl font-semibold">Student enrollment links</h2>
            <p className="mt-1 text-sm theme-text-muted">
              Generate a secure link for an open practice period. A link is shown only when issued.
            </p>
          </div>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                const issued = await tpConfigurationAPI.issueLink(Number(periodId), days);
                setIssuedUrl(issued.enrollment_url);
                setCopyMessage('');
                setLinks(await tpConfigurationAPI.links());
              }, 'Enrollment link generated. Copy it now.');
            }}
          >
            <label className="grid min-w-48 flex-1 gap-1 text-sm font-medium">
              Eligible period
              <select
                required
                className={inputClass}
                value={periodId}
                onChange={(event) => setPeriodId(event.target.value)}
              >
                <option value="">Select an open period</option>
                {openPeriods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid w-36 gap-1 text-sm font-medium">
              Validity in days
              <input
                required
                type="number"
                min={1}
                max={30}
                className={inputClass}
                value={days}
                onChange={(event) => setDays(Number(event.target.value))}
              />
            </label>
            <Button type="submit" disabled={busy || !openPeriods.length}>
              <Link2 size={16} />
              {busy ? 'Generating…' : 'Generate link'}
            </Button>
          </form>
          {!openPeriods.length && (
            <p className="text-sm theme-text-muted">
              Open a practice period before generating an enrollment link.
            </p>
          )}
          {issuedUrl && (
            <div role="status" className="theme-warning-surface rounded-lg border theme-border p-4">
              <p className="font-medium">Copy this link now. It cannot be retrieved later.</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(issuedUrl)
                      .then(() => setCopyMessage('Link copied to clipboard.'))
                      .catch(() => setCopyMessage('Copy failed. Select and copy the link below.'))
                  }
                >
                  <Clipboard size={16} /> Copy link
                </Button>
                <input
                  readOnly
                  aria-label="New enrollment link"
                  className={inputClass + ' min-w-0 flex-1 text-sm'}
                  value={issuedUrl}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </div>
              {copyMessage && (
                <p role="status" className="mt-2 text-sm">
                  {copyMessage}
                </p>
              )}
            </div>
          )}
          {!links.length ? (
            <p className="theme-surface-muted rounded-lg p-6 text-center theme-text-muted">
              No enrollment links have been issued.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Link</TableHead>
                  <TableHead>Practice period</TableHead>
                  <TableHead>Expiration</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {links.map((link) => {
                  const expired = new Date(link.expires_at).getTime() <= now;
                  const status = link.revoked_at ? 'Revoked' : expired ? 'Expired' : 'Active';
                  return (
                    <TableRow key={link.id}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <Link2 size={15} /> Link {link.id}
                        </span>
                      </TableCell>
                      <TableCell>{periodName(link.period_id)}</TableCell>
                      <TableCell>{dateTime(link.expires_at)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            status === 'Active'
                              ? 'success'
                              : status === 'Expired'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {!link.revoked_at && (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            onClick={() => confirm('revoke-link', link.id)}
                          >
                            Revoke
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>
      )}

      <ResponsiveActionSheet
        open={dialog !== null}
        onClose={closeDialog}
        closeDisabled={busy}
        title={
          dialog === 'create'
            ? 'Create practice period'
            : dialog === 'invite'
              ? 'Invite lecturer'
              : dialog === 'close'
                ? 'Close practice period'
                : dialog === 'revoke-invite'
                  ? 'Revoke invitation'
                  : 'Revoke enrollment link'
        }
        description={
          dialog === 'close'
            ? 'Closing this period affects enrollment and supervision.'
            : dialog === 'revoke-link'
              ? 'This link will stop accepting new enrollments.'
              : undefined
        }
      >
        {error && (
          <p role="alert" className="theme-danger-surface mb-4 rounded-lg p-3 text-sm">
            {error}
          </p>
        )}
        {dialog === 'create' && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void run(
                async () => {
                  const period = await tpConfigurationAPI.createPeriod({
                    name,
                    code,
                    starts_on: startsOn,
                    ends_on: endsOn,
                  });
                  setPeriods((rows) => [period, ...rows]);
                  setName('');
                  setCode('');
                  setStartsOn('');
                  setEndsOn('');
                },
                'Practice period created.',
                true,
              );
            }}
          >
            <label className="grid gap-1 text-sm font-medium">
              Period name
              <input
                required
                className={inputClass}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Unique code
              <input
                required
                className={inputClass}
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Start date
                <input
                  required
                  type="date"
                  className={inputClass}
                  value={startsOn}
                  onChange={(event) => setStartsOn(event.target.value)}
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                End date
                <input
                  required
                  type="date"
                  min={startsOn || undefined}
                  className={inputClass}
                  value={endsOn}
                  onChange={(event) => setEndsOn(event.target.value)}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={closeDialog} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Creating…' : 'Create period'}
              </Button>
            </div>
          </form>
        )}
        {dialog === 'invite' && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void run(
                async () => {
                  await tpConfigurationAPI.invite(email);
                  setInvites(await tpConfigurationAPI.invitations());
                  setEmail('');
                },
                'Lecturer invitation sent.',
                true,
              );
            }}
          >
            <label className="grid gap-1 text-sm font-medium">
              Institutional email
              <input
                required
                type="email"
                className={inputClass}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={closeDialog} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Sending…' : 'Send invitation'}
              </Button>
            </div>
          </form>
        )}
        {(dialog === 'close' || dialog === 'revoke-invite' || dialog === 'revoke-link') && (
          <div className="space-y-4">
            <p>
              {dialog === 'close'
                ? 'Close ' + periodName(target) + '?'
                : dialog === 'revoke-invite'
                  ? 'Revoke this pending lecturer invitation?'
                  : 'Revoke this enrollment link?'}
            </p>
            {dialog === 'revoke-link' && (
              <label className="grid gap-1 text-sm font-medium">
                Reason for revocation
                <input
                  required
                  className={inputClass}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={closeDialog} disabled={busy}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={busy || (dialog === 'revoke-link' && !reason.trim())}
                onClick={() =>
                  void run(
                    async () => {
                      if (dialog === 'close') {
                        const updated = await tpConfigurationAPI.updatePeriod(target, {
                          status: 'CLOSED',
                        });
                        setPeriods((rows) =>
                          rows.map((row) => (row.id === target ? updated : row)),
                        );
                      } else if (dialog === 'revoke-invite') {
                        await tpConfigurationAPI.revokeInvitation(target);
                        setInvites(await tpConfigurationAPI.invitations());
                      } else {
                        await tpConfigurationAPI.revokeLink(target, reason.trim());
                        setLinks(await tpConfigurationAPI.links());
                      }
                    },
                    dialog === 'close' ? 'Practice period closed.' : 'Revocation completed.',
                    true,
                  )
                }
              >
                {busy ? 'Working…' : dialog === 'close' ? 'Close period' : 'Confirm revoke'}
              </Button>
            </div>
          </div>
        )}
      </ResponsiveActionSheet>
    </div>
  );
}
