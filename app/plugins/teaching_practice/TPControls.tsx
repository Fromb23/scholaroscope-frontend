'use client';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/app/components/ui/Button';
import { Select } from '@/app/components/ui/Select';
import { AppErrorBanner } from '@/app/components/ui/errors/AppErrorBanner';
import { resolveTeachingError, type AppError } from '@/app/core/errors';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import type { Option } from './placementSetupFields';

export type Fields = Record<string, unknown>;
export const value = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const number = (f: FormData, k: string) => Number(value(f, k));
export const ids = (f: FormData, k: string) => f.getAll(k).map(Number);
export const instant = (f: FormData, k: string) => new Date(value(f, k)).toISOString();
export const labels = (items: string[]) =>
  items.map((value) => ({ value, label: value.replaceAll('_', ' ') }));

export function Choice({
  name,
  label,
  options,
  initial = '',
  onChange,
  optional = false,
}: {
  name: string;
  label: string;
  options: Option[];
  initial?: number | string;
  onChange?: (value: string) => void;
  optional?: boolean;
}) {
  return (
    <Select
      name={name}
      label={label}
      options={[
        { value: '', label: options.length ? 'Select…' : 'No available choices' },
        ...options,
      ]}
      required={!optional}
      optional={optional}
      defaultValue={initial}
      onChange={(e) => onChange?.(e.target.value)}
    />
  );
}

export function Notes({
  name,
  label,
  initial,
  optional = false,
}: {
  name: string;
  label: string;
  initial?: string;
  optional?: boolean;
}) {
  return (
    <label className="block text-sm">
      {label}
      {optional ? ' (optional)' : ''}
      <textarea
        name={name}
        required={!optional}
        defaultValue={initial}
        className="theme-input theme-focus-ring mt-1 block w-full rounded-lg border p-2"
        rows={3}
      />
    </label>
  );
}

export function Task({
  label,
  children,
  submit,
  danger,
  disabled,
}: {
  label: string;
  children?: ReactNode;
  submit: (data: FormData) => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
    >
      {children}
      <Button type="submit" disabled={disabled} variant={danger ? 'danger' : 'primary'}>
        {label}
      </Button>
    </form>
  );
}

export type Command<A extends string> = {
  action: A;
  data: Fields;
  operation_id: string;
  expected_revision: number;
};
export function useTPCommand<A extends string, R extends { mutation?: { replayed: boolean } }>(
  recordId: string,
  execute: (command: Command<A>) => Promise<R>,
  refresh: (action: A, denied: boolean) => Promise<unknown>,
) {
  const protectedWrite = useProtectedCommand<Command<A>, R>({
    domain: 'teaching-practice',
    recordId,
    execute,
  });
  const [error, setError] = useState<AppError>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const { storageState, storageMessage, hasPendingOperation } = protectedWrite;
  const blocked = busy || !['idle', 'saved', 'saving'].includes(storageState);
  async function attempt(create?: (operation_id: string) => Command<A>) {
    if (blocked || running.current || (create && protectedWrite.currentPendingOperation())) return;
    running.current = true;
    setBusy(true);
    setError(undefined);
    setNotice('');
    let action = protectedWrite.pendingOperation?.action;
    try {
      const result = await protectedWrite.submit((id) => {
        const cmd = create!(id);
        action = cmd.action;
        return cmd;
      });
      if (action) await refresh(action, false);
      setNotice(
        result.mutation?.replayed
          ? 'Earlier submission accepted. Records refreshed.'
          : 'Submission accepted.',
      );
      return result;
    } catch (reason) {
      const issue = resolveTeachingError(reason, {
        action: 'save',
        entityLabel: 'Teaching Practice records',
      });
      setError(issue);
      if (action && [401, 403, 404, 409].includes(issue.rawStatus ?? 0)) {
        await refresh(action, issue.rawStatus !== 409);
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const status = (
    <div aria-live="polite" className="space-y-2">
      {error && <AppErrorBanner error={error} />}
      {error?.fieldErrors &&
        Object.entries(error.fieldErrors).map(([field, issues]) => (
          <p key={field}>
            {field.replaceAll('_', ' ')} · {issues.join(' ')}
          </p>
        ))}
      {storageMessage && <p>{storageMessage}</p>}
      {busy ? <p>Saving changes…</p> : notice && <p>{notice}</p>}
      {hasPendingOperation && !busy && (
        <Button disabled={blocked} onClick={() => void attempt()}>
          Retry the same submission
        </Button>
      )}
    </div>
  );
  return {
    status,
    disabled: blocked || hasPendingOperation,
    send: (action: A, data: Fields, expected_revision = 0) =>
      attempt((operation_id) => ({ action, data, operation_id, expected_revision })),
  };
}
