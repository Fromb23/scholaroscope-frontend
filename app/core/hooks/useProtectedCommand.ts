'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';

import { useAuth } from '@/app/context/AuthContext';
import {
  assertExactPendingOperation,
  ClassroomDraftDomain,
  DraftStorageConflictError,
  useClassroomDraft,
} from '@/app/core/drafts/classroomDraft';
import { ApiError } from '@/app/core/types/errors';

type ExpectedRevision = number | string | Record<string, number | string>;

export type ProtectedCommandContent = {
  operation_id: string;
  expected_revision?: ExpectedRevision;
  expected_revisions?: Record<string, number>;
};

interface ProtectedCommandOptions<TContent extends ProtectedCommandContent, TResult> {
  domain: ClassroomDraftDomain;
  recordId: number | string | null;
  enabled?: boolean;
  validateContent?: (content: TContent) => boolean;
  execute: (content: TContent) => Promise<TResult>;
}

function isDefinitiveRejection(error: unknown): boolean {
  const status = (error as ApiError)?.response?.status;
  return typeof status === 'number'
    && status >= 400
    && status < 500
    && ![408, 425, 429].includes(status);
}

/** Durable command adapter for explicit transitions and non-row mutations. */
export function useProtectedCommand<
  TContent extends ProtectedCommandContent,
  TResult,
>({ domain, recordId, enabled = true, validateContent, execute }: ProtectedCommandOptions<TContent, TResult>) {
  const { user, activeOrg, workspaceGeneration } = useAuth();
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const protection = useClassroomDraft({
    scope: user?.id && activeOrg?.id && recordId !== null
      ? { userId: user.id, organizationId: activeOrg.id, domain, recordId }
      : null,
    enabled: Boolean(enabled && user?.id && activeOrg?.id && recordId !== null),
    workspaceGeneration,
    validate: useCallback((payload) => {
      const pending = payload.pendingOperation;
      if (!pending) return true;
      const content = pending.content as TContent;
      const expected = content.expected_revisions ?? content.expected_revision;
      return content.operation_id === pending.operationId
        && JSON.stringify(expected) === JSON.stringify(pending.expectedRevision)
        && (validateContent?.(content) ?? true);
    }, [validateContent]),
  });

  const clearPending = useCallback((operationId: string) => {
    protection.updatePayload((current) => {
      if (current.pendingOperation?.operationId !== operationId) return current;
      const next = { ...current };
      delete next.pendingOperation;
      return next;
    });
  }, [protection]);

  const submit = useCallback(async (createContent: (operationId: string) => TContent) => {
    const capturedAuthority = protection.captureAuthority();
    const assertCurrentAuthority = () => {
      if (!mounted.current) {
        throw new DraftStorageConflictError('This workspace view closed before the save finished.');
      }
      protection.assertCurrentAuthority(capturedAuthority);
    };
    assertCurrentAuthority();
    const existing = protection.snapshot().payload.pendingOperation;
    const exact = (existing?.content as TContent | undefined)
      ?? createContent(crypto.randomUUID());
    const expected = exact.expected_revisions ?? exact.expected_revision;
    if (expected === undefined) {
      throw new Error('A protected command requires an expected revision.');
    }
    const submittedDraft = existing?.submittedDraft ?? protection.snapshot();
    if (!existing) {
      protection.updatePayload((current) => ({
        ...current,
        pendingOperation: {
          operationId: exact.operation_id,
          expectedRevision: expected,
          content: exact,
          submittedDraft,
          createdAt: new Date().toISOString(),
        },
      }));
    }
    try {
      const snapshot = protection.snapshot();
      assertExactPendingOperation(snapshot, exact.operation_id, exact);
      // Every attempt confirms the exact immutable command is durable first.
      await protection.persistSnapshot(snapshot);
      assertCurrentAuthority();
      const result = await execute(exact);
      assertCurrentAuthority();
      protection.acknowledge(submittedDraft);
      clearPending(exact.operation_id);
      return result;
    } catch (error) {
      if (isDefinitiveRejection(error)) {
        assertCurrentAuthority();
        clearPending(exact.operation_id);
      }
      throw error;
    }
  }, [clearPending, execute, protection]);

  const pending = protection.payload.pendingOperation?.content as TContent | undefined;
  return {
    submit,
    currentPendingOperation: () => (
      protection.snapshot().payload.pendingOperation?.content as TContent | undefined
    ) ?? null,
    hasPendingOperation: Boolean(pending),
    pendingOperation: pending ?? null,
    draftRows: protection.payload.rows,
    setDraftField: (row: string, field: string, base: unknown, local: unknown) => {
      protection.updatePayload((current) => {
        const fields = { ...(current.rows[row] ?? {}) };
        if (JSON.stringify(base) === JSON.stringify(local)) delete fields[field];
        else fields[field] = { base: field in fields ? fields[field].base : base, local };
        return { ...current, rows: { ...current.rows, [row]: fields } };
      });
    },
    clearDraftField: (row: string, field: string) => {
      protection.updatePayload((current) => {
        const fields = { ...(current.rows[row] ?? {}) };
        delete fields[field];
        return { ...current, rows: { ...current.rows, [row]: fields } };
      });
    },
    resolvePendingOperation: () => pending
      ? submit(() => pending)
      : Promise.resolve(null),
    storageState: protection.storageState,
    storageMessage: protection.storageMessage,
  };
}
