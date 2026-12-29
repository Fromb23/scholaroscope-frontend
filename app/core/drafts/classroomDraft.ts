import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export const CLASSROOM_DRAFT_SCHEMA_VERSION = 1;
export const CLASSROOM_DRAFT_LIMIT_PER_USER = 50;
const CLASSROOM_DRAFT_WRITE_DELAY_MS = 200;

export type ClassroomDraftDomain =
  | 'teaching-practice'
  | 'scheme-creation'
  | 'scheme-generation'
  | 'lesson-deletion'
  | 'lesson-preparation'
  | 'scheme-review'
  | 'scheme-lifecycle'
  | 'scheme-edit'
  | 'scheme-lesson'
  | 'attendance'
  | 'assessment-scores'
  | 'assignment-marking'
  | 'assignment-group-marking'
  | 'project-evaluation'
  | 'project-observation'
  | 'lesson-reflection'
  | 'lesson-follow-up-selections'
  | 'lesson-plan-edit'
  | 'cbc-evidence'
  | 'cbc-practical-upload'
  | 'cbc-follow-up'
  | 'learner-transition'
  | 'learner-admission'
  | 'learner-subject-membership'
  | 'academic-year-transition'
  | 'grade-policy'
  | 'assignment-authoring'
  | 'assignment-authoring-create'
  | 'assignment-audience'
  | 'cbc-report-policy'
  | 'cbc-report-policy-clone'
  | 'cbc-result-publication'
  | 'cbc-term-policy-plan';

export interface ClassroomDraftScope {
  userId: number;
  organizationId: number;
  domain: ClassroomDraftDomain;
  recordId: number | string;
}

export interface DraftFieldChange {
  base: unknown;
  local: unknown;
  server?: unknown;
  conflict?: boolean;
  invalid?: boolean;
}

export type DraftRowChanges = Record<string, Record<string, DraftFieldChange>>;

export interface ClassroomDraftPayload {
  rows: DraftRowChanges;
  pendingOperation?: PendingMutationOperation;
}

export interface PendingMutationOperation {
  operationId: string;
  expectedRevision: number | string | Record<string, number | string>;
  content: unknown;
  submittedDraft: {
    localRevision: number;
    payload: { rows: DraftRowChanges };
  };
  createdAt: string;
}

export interface ClassroomDraftEnvelope {
  schemaVersion: typeof CLASSROOM_DRAFT_SCHEMA_VERSION;
  key: string;
  scope: ClassroomDraftScope;
  storageRevision: number;
  localRevision: number;
  updatedAt: string;
  payload: ClassroomDraftPayload;
}

export type DraftStorageState =
  | 'loading'
  | 'idle'
  | 'saving'
  | 'saved'
  | 'conflict'
  | 'unavailable'
  | 'limit-reached';

export class DraftStorageConflictError extends Error {
  constructor(message = 'This draft was changed in another tab.') {
    super(message);
    this.name = 'DraftStorageConflictError';
  }
}

class DraftStorageLimitError extends Error {
  constructor() {
    super(`This account already has ${CLASSROOM_DRAFT_LIMIT_PER_USER} protected drafts on this device.`);
    this.name = 'DraftStorageLimitError';
  }
}

class DraftStorageUnavailableError extends Error {
  constructor(message = 'Local draft protection is unavailable in this browser.') {
    super(message);
    this.name = 'DraftStorageUnavailableError';
  }
}

export function classroomDraftKey(scope: ClassroomDraftScope): string {
  return [scope.userId, scope.organizationId, scope.domain, scope.recordId].join(':');
}

export function assertExactPendingOperation(
  snapshot: ClassroomDraftSnapshot,
  operationId: string,
  content: unknown,
): PendingMutationOperation {
  const pending = snapshot.payload.pendingOperation;
  if (
    !pending
    || pending.operationId !== operationId
    || JSON.stringify(pending.content) !== JSON.stringify(content)
  ) {
    throw new DraftStorageUnavailableError(
      'The pending classroom operation changed before it could be protected.'
    );
  }
  return pending;
}

function isClassroomDraftScope(value: unknown): value is ClassroomDraftScope {
  if (!value || typeof value !== 'object') return false;
  const scope = value as Partial<ClassroomDraftScope>;
  return Number.isInteger(scope.userId)
    && Number.isInteger(scope.organizationId)
    && (
      Number.isInteger(scope.recordId)
      || (typeof scope.recordId === 'string' && scope.recordId.length > 0 && scope.recordId.length <= 160)
    )
    && (
      scope.domain === 'teaching-practice'
      || scope.domain === 'scheme-lifecycle'
      || scope.domain === 'scheme-creation'
      || scope.domain === 'scheme-generation'
      || scope.domain === 'lesson-deletion'
      || scope.domain === 'attendance'
      || scope.domain === 'assessment-scores'
      || scope.domain === 'assignment-marking'
      || scope.domain === 'assignment-group-marking'
      || scope.domain === 'project-evaluation'
      || scope.domain === 'project-observation'
      || scope.domain === 'lesson-reflection'
      || scope.domain === 'lesson-follow-up-selections'
      || scope.domain === 'lesson-plan-edit'
      || scope.domain === 'cbc-evidence'
      || scope.domain === 'cbc-practical-upload'
      || scope.domain === 'cbc-follow-up'
      || scope.domain === 'learner-transition'
      || scope.domain === 'learner-admission'
      || scope.domain === 'learner-subject-membership'
      || scope.domain === 'academic-year-transition'
    );
}

function isDraftFieldChange(value: unknown): value is DraftFieldChange {
  if (!value || typeof value !== 'object') return false;
  return Object.prototype.hasOwnProperty.call(value, 'base')
    && Object.prototype.hasOwnProperty.call(value, 'local');
}

function isClassroomDraftPayload(value: unknown): value is ClassroomDraftPayload {
  if (!value || typeof value !== 'object' || !('rows' in value)) return false;
  const rows = (value as ClassroomDraftPayload).rows;
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return false;
  const rowsValid = Object.values(rows).every((fields) => (
    fields
    && typeof fields === 'object'
    && !Array.isArray(fields)
    && Object.values(fields).every(isDraftFieldChange)
  ));
  if (!rowsValid) return false;
  const pending = (value as ClassroomDraftPayload).pendingOperation;
  return pending === undefined || (
    pending !== null
    && typeof pending === 'object'
    && typeof pending.operationId === 'string'
    && (
      Number.isInteger(pending.expectedRevision)
      || (
        pending.expectedRevision !== null
        && typeof pending.expectedRevision === 'object'
        && !Array.isArray(pending.expectedRevision)
        && Object.values(pending.expectedRevision).every(Number.isInteger)
      )
    )
    && typeof pending.createdAt === 'string'
    && pending.submittedDraft !== null
    && typeof pending.submittedDraft === 'object'
    && Number.isInteger(pending.submittedDraft.localRevision)
    && isClassroomDraftPayload(pending.submittedDraft.payload)
  );
}

function isClassroomDraftEnvelope(value: unknown): value is ClassroomDraftEnvelope {
  if (!value || typeof value !== 'object') return false;
  const envelope = value as Partial<ClassroomDraftEnvelope>;
  return envelope.schemaVersion === CLASSROOM_DRAFT_SCHEMA_VERSION
    && typeof envelope.key === 'string'
    && isClassroomDraftScope(envelope.scope)
    && Number.isInteger(envelope.storageRevision)
    && Number.isInteger(envelope.localRevision)
    && typeof envelope.updatedAt === 'string'
    && isClassroomDraftPayload(envelope.payload);
}

function clone<T>(value: T): T {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value)) as T;
}

function valuesEqual(left: unknown, right: unknown): boolean {
  return Object.is(left, right) || JSON.stringify(left) === JSON.stringify(right);
}

function compactRows(rows: DraftRowChanges): DraftRowChanges {
  return Object.fromEntries(
    Object.entries(rows).filter(([, fields]) => Object.keys(fields).length > 0),
  );
}

export function draftHasChanges(payload: ClassroomDraftPayload): boolean {
  return Object.keys(payload.rows).length > 0 || payload.pendingOperation !== undefined;
}

export function setDraftField(
  payload: ClassroomDraftPayload,
  rowId: number,
  field: string,
  base: unknown,
  local: unknown,
): ClassroomDraftPayload {
  const rowKey = String(rowId);
  const nextRows = { ...payload.rows };
  const nextFields = { ...(nextRows[rowKey] ?? {}) };
  if (valuesEqual(base, local)) {
    delete nextFields[field];
  } else {
    nextFields[field] = { base, local };
  }
  if (Object.keys(nextFields).length === 0) delete nextRows[rowKey];
  else nextRows[rowKey] = nextFields;
  return { ...payload, rows: nextRows };
}

interface DraftServerAdapter {
  rowExists: (rowId: number) => boolean;
  fieldIsValid: (rowId: number, field: string, change: DraftFieldChange) => boolean;
  serverValue: (rowId: number, field: string) => unknown;
}

export function reconcileDraft(
  payload: ClassroomDraftPayload,
  adapter: DraftServerAdapter,
): ClassroomDraftPayload {
  const rows: DraftRowChanges = {};
  for (const [rowKey, fields] of Object.entries(payload.rows)) {
    const rowId = Number(rowKey);
    for (const [field, change] of Object.entries(fields)) {
      if (!adapter.rowExists(rowId) || !adapter.fieldIsValid(rowId, field, change)) {
        rows[rowKey] ??= {};
        rows[rowKey][field] = { ...change, invalid: true, conflict: true };
        continue;
      }
      const server = adapter.serverValue(rowId, field);
      if (valuesEqual(server, change.local)) continue;
      rows[rowKey] ??= {};
      rows[rowKey][field] = valuesEqual(server, change.base)
        ? { base: change.base, local: change.local }
        : { ...change, server, conflict: true };
    }
  }
  return { ...payload, rows: compactRows(rows) };
}

export function acknowledgeDraft(
  current: ClassroomDraftPayload,
  submitted: ClassroomDraftPayload,
): ClassroomDraftPayload {
  const rows = clone(current.rows);
  for (const [rowKey, submittedFields] of Object.entries(submitted.rows)) {
    const currentFields = rows[rowKey];
    if (!currentFields) continue;
    for (const [field, submittedChange] of Object.entries(submittedFields)) {
      const currentChange = currentFields[field];
      if (
        currentChange
        && valuesEqual(currentChange.base, submittedChange.base)
        && valuesEqual(currentChange.local, submittedChange.local)
      ) {
        delete currentFields[field];
      }
    }
    if (Object.keys(currentFields).length === 0) delete rows[rowKey];
  }
  return { ...current, rows };
}

function keepLocalConflicts(payload: ClassroomDraftPayload): ClassroomDraftPayload {
  const rows = clone(payload.rows);
  for (const fields of Object.values(rows)) {
    for (const [field, change] of Object.entries(fields)) {
      if (change.conflict && !change.invalid) {
        fields[field] = {
          base: Object.prototype.hasOwnProperty.call(change, 'server') ? change.server : change.base,
          local: change.local,
        };
      }
    }
  }
  return { ...payload, rows };
}

interface StoredFence { key: string; generation: number }

export interface DraftStorageDriver {
  load(scope: ClassroomDraftScope): Promise<{ envelope: ClassroomDraftEnvelope | null; fence: number }>;
  save(envelope: ClassroomDraftEnvelope, expectedStorageRevision: number, expectedFence: number): Promise<number>;
  remove(scope: ClassroomDraftScope, expectedStorageRevision: number, expectedFence: number): Promise<void>;
  purgeUser(userId: number): Promise<void>;
}

const DB_NAME = 'scholaroscope-classroom-drafts';
const DB_VERSION = 1;
const DRAFT_STORE = 'drafts';
const META_STORE = 'meta';

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new DraftStorageUnavailableError());
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new DraftStorageUnavailableError());
    transaction.onerror = () => reject(transaction.error ?? new DraftStorageUnavailableError());
  });
}

class IndexedDbDraftStorage implements DraftStorageDriver {
  private connection: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new DraftStorageUnavailableError());
    }
    if (!this.connection) {
      this.connection = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(DRAFT_STORE)) {
            const drafts = database.createObjectStore(DRAFT_STORE, { keyPath: 'key' });
            drafts.createIndex('userId', 'scope.userId', { unique: false });
          }
          if (!database.objectStoreNames.contains(META_STORE)) {
            database.createObjectStore(META_STORE, { keyPath: 'key' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new DraftStorageUnavailableError());
        request.onblocked = () => reject(new DraftStorageUnavailableError('Local draft storage is blocked by another browser context.'));
      });
    }
    return this.connection;
  }

  async load(scope: ClassroomDraftScope) {
    const database = await this.open();
    const transaction = database.transaction([DRAFT_STORE, META_STORE], 'readonly');
    const envelopeValue = await requestResult(transaction.objectStore(DRAFT_STORE).get(classroomDraftKey(scope)));
    const fenceValue = await requestResult(transaction.objectStore(META_STORE).get(`user:${scope.userId}`));
    await transactionDone(transaction);
    if (envelopeValue != null && !isClassroomDraftEnvelope(envelopeValue)) {
      throw new DraftStorageUnavailableError('A protected draft uses an unsupported or malformed format. It was left on this device for recovery.');
    }
    return {
      envelope: envelopeValue ?? null,
      fence: (fenceValue as StoredFence | undefined)?.generation ?? 0,
    };
  }

  async save(envelope: ClassroomDraftEnvelope, expectedStorageRevision: number, expectedFence: number) {
    const database = await this.open();
    const transaction = database.transaction([DRAFT_STORE, META_STORE], 'readwrite');
    const drafts = transaction.objectStore(DRAFT_STORE);
    const meta = transaction.objectStore(META_STORE);
    const current = await requestResult(drafts.get(envelope.key)) as ClassroomDraftEnvelope | undefined;
    const fence = await requestResult(meta.get(`user:${envelope.scope.userId}`)) as StoredFence | undefined;
    if ((fence?.generation ?? 0) !== expectedFence) {
      transaction.abort();
      throw new DraftStorageConflictError('This account draft session was cleared or replaced.');
    }
    if ((current?.storageRevision ?? 0) !== expectedStorageRevision) {
      transaction.abort();
      throw new DraftStorageConflictError();
    }
    if (!current) {
      const count = await requestResult(drafts.index('userId').count(envelope.scope.userId));
      if (count >= CLASSROOM_DRAFT_LIMIT_PER_USER) {
        transaction.abort();
        throw new DraftStorageLimitError();
      }
    }
    const nextRevision = expectedStorageRevision + 1;
    drafts.put({ ...envelope, storageRevision: nextRevision });
    await transactionDone(transaction);
    return nextRevision;
  }

  async remove(scope: ClassroomDraftScope, expectedStorageRevision: number, expectedFence: number) {
    const database = await this.open();
    const transaction = database.transaction([DRAFT_STORE, META_STORE], 'readwrite');
    const drafts = transaction.objectStore(DRAFT_STORE);
    const current = await requestResult(drafts.get(classroomDraftKey(scope))) as ClassroomDraftEnvelope | undefined;
    const fence = await requestResult(transaction.objectStore(META_STORE).get(`user:${scope.userId}`)) as StoredFence | undefined;
    if ((fence?.generation ?? 0) !== expectedFence || (current?.storageRevision ?? 0) !== expectedStorageRevision) {
      transaction.abort();
      throw new DraftStorageConflictError();
    }
    if (current) drafts.delete(current.key);
    await transactionDone(transaction);
  }

  async purgeUser(userId: number) {
    const database = await this.open();
    const transaction = database.transaction([DRAFT_STORE, META_STORE], 'readwrite');
    const drafts = transaction.objectStore(DRAFT_STORE);
    const meta = transaction.objectStore(META_STORE);
    const fenceKey = `user:${userId}`;
    const currentFence = await requestResult(meta.get(fenceKey)) as StoredFence | undefined;
    meta.put({ key: fenceKey, generation: (currentFence?.generation ?? 0) + 1 });
    const keys = await requestResult(drafts.index('userId').getAllKeys(userId));
    keys.forEach((key) => drafts.delete(key));
    await transactionDone(transaction);
  }
}

let storageDriver: DraftStorageDriver = new IndexedDbDraftStorage();

export function setClassroomDraftStorageForTests(driver: DraftStorageDriver): void {
  storageDriver = driver;
}

export function resetClassroomDraftStorageForTests(): void {
  storageDriver = new IndexedDbDraftStorage();
}

export function createMemoryClassroomDraftStorage(): DraftStorageDriver {
  const drafts = new Map<string, ClassroomDraftEnvelope>();
  const fences = new Map<number, number>();
  return {
    async load(scope) {
      return { envelope: clone(drafts.get(classroomDraftKey(scope)) ?? null), fence: fences.get(scope.userId) ?? 0 };
    },
    async save(envelope, expectedStorageRevision, expectedFence) {
      const current = drafts.get(envelope.key);
      if ((fences.get(envelope.scope.userId) ?? 0) !== expectedFence || (current?.storageRevision ?? 0) !== expectedStorageRevision) {
        throw new DraftStorageConflictError();
      }
      if (!current && [...drafts.values()].filter((item) => item.scope.userId === envelope.scope.userId).length >= CLASSROOM_DRAFT_LIMIT_PER_USER) {
        throw new DraftStorageLimitError();
      }
      const next = expectedStorageRevision + 1;
      drafts.set(envelope.key, clone({ ...envelope, storageRevision: next }));
      return next;
    },
    async remove(scope, expectedStorageRevision, expectedFence) {
      const key = classroomDraftKey(scope);
      const current = drafts.get(key);
      if ((fences.get(scope.userId) ?? 0) !== expectedFence || (current?.storageRevision ?? 0) !== expectedStorageRevision) {
        throw new DraftStorageConflictError();
      }
      drafts.delete(key);
    },
    async purgeUser(userId) {
      fences.set(userId, (fences.get(userId) ?? 0) + 1);
      for (const [key, draft] of drafts) if (draft.scope.userId === userId) drafts.delete(key);
    },
  };
}

export async function purgeClassroomDraftsForUser(userId: number): Promise<void> {
  await storageDriver.purgeUser(userId);
}

interface UseClassroomDraftOptions {
  scope: ClassroomDraftScope | null;
  enabled: boolean;
  workspaceGeneration: number;
  validate: (payload: ClassroomDraftPayload) => boolean;
}

interface ClassroomDraftSnapshot {
  localRevision: number;
  payload: ClassroomDraftPayload;
}

const EMPTY_DRAFT: ClassroomDraftPayload = { rows: {} };

export function useClassroomDraft({ scope, enabled, workspaceGeneration, validate }: UseClassroomDraftOptions) {
  const [payload, setPayloadState] = useState<ClassroomDraftPayload>(EMPTY_DRAFT);
  const [localRevision, setLocalRevision] = useState(0);
  const [persistedRevision, setPersistedRevision] = useState(0);
  const [storageState, setStorageState] = useState<DraftStorageState>(enabled ? 'loading' : 'idle');
  const [storageMessage, setStorageMessage] = useState<string | null>(null);
  const storageRevisionRef = useRef(0);
  const fenceRef = useRef(0);
  const hydratedRef = useRef(false);
  const operationRef = useRef(Promise.resolve());
  const scopeKey = scope ? classroomDraftKey(scope) : null;
  const authorityKey = scopeKey ? `${scopeKey}@${workspaceGeneration}` : null;
  const scopeRef = useRef(authorityKey);
  const payloadRef = useRef(payload);
  const localRevisionRef = useRef(localRevision);
  const persistedRevisionRef = useRef(persistedRevision);
  payloadRef.current = payload;
  localRevisionRef.current = localRevision;
  persistedRevisionRef.current = persistedRevision;
  scopeRef.current = authorityKey;

  useEffect(() => {
    setPayloadState(EMPTY_DRAFT);
    setLocalRevision(0);
    setPersistedRevision(0);
    storageRevisionRef.current = 0;
    fenceRef.current = 0;
    hydratedRef.current = false;
    setStorageMessage(null);
    if (!enabled || !scope || !scopeKey) {
      setStorageState('idle');
      return;
    }
    const requestedAuthorityKey = authorityKey;
    setStorageState('loading');
    void storageDriver.load(scope).then(({ envelope, fence }) => {
      if (scopeRef.current !== requestedAuthorityKey) return;
      fenceRef.current = fence;
      storageRevisionRef.current = envelope?.storageRevision ?? 0;
      hydratedRef.current = true;
      if (envelope) {
        if (!validate(envelope.payload)) {
          throw new DraftStorageUnavailableError('A protected draft does not match this classroom workflow. It was left on this device for recovery.');
        }
        const editsBeforeHydration = localRevisionRef.current;
        setPayloadState((current) => {
          const rows = clone(envelope.payload.rows);
          for (const [rowKey, fields] of Object.entries(current.rows)) {
            rows[rowKey] = { ...(rows[rowKey] ?? {}), ...fields };
          }
          return { ...envelope.payload, rows };
        });
        setLocalRevision(Math.max(editsBeforeHydration > 0 ? envelope.localRevision + 1 : 0, envelope.localRevision));
        setPersistedRevision(envelope.localRevision);
      }
      setStorageState(envelope ? 'saved' : 'idle');
    }).catch((error: unknown) => {
      if (scopeRef.current !== requestedAuthorityKey) return;
      setStorageState('unavailable');
      setStorageMessage(error instanceof Error ? error.message : 'Local draft protection is unavailable.');
    });
  // validate is intentionally adapter-owned and should be stable.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, scopeKey, workspaceGeneration]);

  const updatePayload = useCallback((updater: (current: ClassroomDraftPayload) => ClassroomDraftPayload) => {
    const current = payloadRef.current;
    const next = updater(current);
    if (JSON.stringify(current) === JSON.stringify(next)) return;
    payloadRef.current = next;
    setPayloadState(next);
    const nextRevision = localRevisionRef.current + 1;
    localRevisionRef.current = nextRevision;
    setLocalRevision(nextRevision);
  }, []);

  const recordStorageFailure = useCallback((error: unknown) => {
    if (error instanceof DraftStorageConflictError) setStorageState('conflict');
    else if (error instanceof DraftStorageLimitError) setStorageState('limit-reached');
    else setStorageState('unavailable');
    setStorageMessage(error instanceof Error ? error.message : 'Local draft protection failed.');
  }, []);

  const persistSnapshot = useCallback(async (snapshot: ClassroomDraftSnapshot, timeoutMs = 2000) => {
    if (!enabled || !scope || !scopeKey || !hydratedRef.current || scopeRef.current !== authorityKey) {
      throw new DraftStorageConflictError('The workspace changed before this save was protected.');
    }
    const requestedAuthorityKey = authorityKey;
    setStorageState('saving');
    const write = operationRef.current.catch(() => undefined).then(async () => {
      if (scopeRef.current !== requestedAuthorityKey) {
        throw new DraftStorageConflictError('The workspace changed before this save was protected.');
      }
      const envelope: ClassroomDraftEnvelope = {
        schemaVersion: CLASSROOM_DRAFT_SCHEMA_VERSION,
        key: scopeKey,
        scope,
        storageRevision: storageRevisionRef.current,
        localRevision: snapshot.localRevision,
        updatedAt: new Date().toISOString(),
        payload: clone(snapshot.payload),
      };
      storageRevisionRef.current = await storageDriver.save(
        envelope, storageRevisionRef.current, fenceRef.current,
      );
      if (scopeRef.current !== requestedAuthorityKey) {
        throw new DraftStorageConflictError('The workspace changed before this save was protected.');
      }
      persistedRevisionRef.current = Math.max(persistedRevisionRef.current, snapshot.localRevision);
      setPersistedRevision((current) => Math.max(current, snapshot.localRevision));
      setStorageState('saved');
      setStorageMessage(null);
    });
    operationRef.current = write.catch(() => undefined);
    try {
      await Promise.race([
        write,
        new Promise<never>((_, reject) => globalThis.setTimeout(
          () => reject(new DraftStorageUnavailableError('The save could not be protected on this device in time. Try again.')),
          timeoutMs,
        )),
      ]);
    } catch (error) {
      if (scopeRef.current === requestedAuthorityKey) recordStorageFailure(error);
      throw error;
    }
  }, [authorityKey, enabled, recordStorageFailure, scope, scopeKey]);

  useEffect(() => {
    if (!enabled || !scope || !scopeKey || !hydratedRef.current || localRevision <= persistedRevision) return;
    const requestedScopeKey = scopeKey;
    const requestedAuthorityKey = authorityKey;
    const scheduledRevision = localRevision;
    const scheduledPayload = clone(payload);
    setStorageState('saving');
    const timer = globalThis.setTimeout(() => {
      const write = operationRef.current.catch(() => undefined).then(async () => {
        if (scopeRef.current !== requestedAuthorityKey) return;
        if (!draftHasChanges(scheduledPayload)) {
          await storageDriver.remove(scope, storageRevisionRef.current, fenceRef.current);
          storageRevisionRef.current = 0;
        } else {
          const envelope: ClassroomDraftEnvelope = {
            schemaVersion: CLASSROOM_DRAFT_SCHEMA_VERSION,
            key: requestedScopeKey,
            scope,
            storageRevision: storageRevisionRef.current,
            localRevision: scheduledRevision,
            updatedAt: new Date().toISOString(),
            payload: scheduledPayload,
          };
          storageRevisionRef.current = await storageDriver.save(
            envelope,
            storageRevisionRef.current,
            fenceRef.current,
          );
        }
        if (scopeRef.current !== requestedAuthorityKey) return;
        setPersistedRevision((current) => Math.max(current, scheduledRevision));
        persistedRevisionRef.current = Math.max(persistedRevisionRef.current, scheduledRevision);
        setStorageState('saved');
      });
      operationRef.current = write.catch((error: unknown) => {
        if (scopeRef.current !== requestedAuthorityKey) return;
        recordStorageFailure(error);
      });
    }, CLASSROOM_DRAFT_WRITE_DELAY_MS);
    return () => globalThis.clearTimeout(timer);
  }, [authorityKey, enabled, localRevision, payload, persistedRevision, recordStorageFailure, scope, scopeKey]);

  const hasChanges = draftHasChanges(payload);
  const hasConflicts = useMemo(() => Object.values(payload.rows).some((fields) => (
    Object.values(fields).some((change) => change.conflict || change.invalid)
  )), [payload.rows]);
  const durablyPersisted = !hasChanges || persistedRevision >= localRevision;

  useEffect(() => {
    if (!hasChanges || typeof window === 'undefined' || typeof document === 'undefined') return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const linkNavigation = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.href === window.location.href) return;
      const message = durablyPersisted
        ? 'These changes are saved on this device but not yet in school records. Leave this page?'
        : 'This draft is still being saved on this device. Leaving now may lose the latest changes. Leave this page?';
      if (!window.confirm(message)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', linkNavigation, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', linkNavigation, true);
    };
  }, [durablyPersisted, hasChanges]);

  const snapshot = useCallback((): ClassroomDraftSnapshot => ({
    localRevision: localRevisionRef.current,
    payload: clone(payloadRef.current),
  }), []);

  const captureAuthority = useCallback(() => scopeRef.current, []);

  const assertCurrentAuthority = useCallback((capturedAuthority: string | null) => {
    if (!capturedAuthority || scopeRef.current !== capturedAuthority) {
      throw new DraftStorageConflictError(
        'The workspace changed while this save was in flight. Refresh the current workspace before continuing.'
      );
    }
  }, []);

  const waitUntilPersisted = useCallback(async (revision: number, timeoutMs = 2000) => {
    const startedAt = Date.now();
    while (persistedRevisionRef.current < revision) {
      if (scopeRef.current !== authorityKey) {
        throw new DraftStorageConflictError('The workspace changed before this save was protected.');
      }
      if (Date.now() - startedAt >= timeoutMs) {
        throw new DraftStorageUnavailableError('The save could not be protected on this device in time. Try again.');
      }
      await new Promise((resolve) => globalThis.setTimeout(resolve, 20));
    }
  }, [authorityKey]);

  const acknowledge = useCallback((submitted: ClassroomDraftSnapshot) => {
    updatePayload((current) => acknowledgeDraft(current, submitted.payload));
  }, [updatePayload]);

  const discard = useCallback(() => {
    updatePayload(() => EMPTY_DRAFT);
  }, [updatePayload]);

  const keepLocal = useCallback(() => {
    updatePayload(keepLocalConflicts);
  }, [updatePayload]);

  return {
    payload,
    updatePayload,
    snapshot,
    captureAuthority,
    assertCurrentAuthority,
    waitUntilPersisted,
    persistSnapshot,
    acknowledge,
    discard,
    keepLocal,
    hasChanges,
    hasConflicts,
    durablyPersisted,
    storageState,
    storageMessage,
  };
}
