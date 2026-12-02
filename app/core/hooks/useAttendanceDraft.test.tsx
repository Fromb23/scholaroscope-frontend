import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createMemoryClassroomDraftStorage,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import { useAttendanceDraft } from './useAttendanceDraft';
import type { AttendanceRecord, BulkAttendanceData, BulkAttendanceResponse } from '@/app/core/types/session';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const records = [
  { student: 1, student_name: 'A Learner', status: '', notes: '' },
  { student: 2, student_name: 'B Learner', status: '', notes: '' },
] as AttendanceRecord[];

const successfulResponse = {
  mutation: {
    operation_id: 'test', replayed: false, accepted_revision: 1,
    current_revision: 1, response_is_current: true, receipt_guaranteed_until: '2027-12-01T00:00:00Z',
  },
} as BulkAttendanceResponse;

type State = ReturnType<typeof useAttendanceDraft>;
let latest: State | null = null;

function Consumer({
  currentRecords,
  onSave,
  onRefresh = vi.fn().mockResolvedValue(null),
  attendanceRevision = 0,
  readOnly = false,
}: {
  currentRecords: AttendanceRecord[];
  onSave: (payload: BulkAttendanceData) => Promise<BulkAttendanceResponse | null>;
  onRefresh?: () => Promise<unknown>;
  attendanceRevision?: number;
  readOnly?: boolean;
}) {
  const state = useAttendanceDraft({
    records: currentRecords,
    onSave,
    onRefresh,
    attendanceRevision,
    userId: 4,
    organizationId: 8,
    sessionId: 12,
    workspaceGeneration: 1,
    readOnly,
  });
  useEffect(() => { latest = state; }, [state]);
  return createElement('attendance-consumer');
}

describe('attendance durable draft integration', () => {
  beforeEach(() => {
    latest = null;
    setClassroomDraftStorageForTests(createMemoryClassroomDraftStorage());
  });
  afterEach(() => resetClassroomDraftStorageForTests());

  it('preserves dirty input across refetch and reports conflicting server changes', async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: vi.fn().mockResolvedValue(successfulResponse) }));
      await Promise.resolve();
    });
    await act(async () => latest!.updateStatus(1, 'PRESENT'));
    expect(latest!.draft[1].status).toBe('PRESENT');

    await act(async () => {
      renderer.update(createElement(Consumer, {
        currentRecords: [{ ...records[0], status: 'LATE' }, records[1]],
        onSave: vi.fn().mockResolvedValue(successfulResponse),
      }));
    });
    expect(latest!.draft[1].status).toBe('PRESENT');
    expect(latest!.draftProtection.hasConflicts).toBe(true);
    await act(async () => renderer.unmount());
  });

  it('acknowledges the exact save snapshot and keeps edits made in flight', async () => {
    let resolveSave!: (value: BulkAttendanceResponse) => void;
    const onSave = vi.fn(() => new Promise<BulkAttendanceResponse>((resolve) => { resolveSave = resolve; }));
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    let savePromise!: Promise<unknown>;
    await act(async () => { savePromise = latest!.save(); });
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await act(async () => latest!.updateNotes(1, 'Arrived after register'));
    await act(async () => {
      resolveSave(successfulResponse);
      await savePromise;
    });
    expect(latest!.draft[1].notes).toBe('Arrived after register');
    expect(latest!.draftProtection.hasChanges).toBe(true);
    expect(onSave).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('does not submit removed roster rows', async () => {
    const onSave = vi.fn().mockResolvedValue(successfulResponse);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    await act(async () => {
      renderer.update(createElement(Consumer, { currentRecords: [records[0]], onSave }));
    });
    await act(async () => { await latest!.save(); });
    expect(onSave).not.toHaveBeenCalled();
    expect(latest!.saveError).toMatch(/removed learner rows/i);
    await act(async () => renderer.unmount());
  });

  it('retains the draft when a save response is rejected or ambiguous', async () => {
    const onSave = vi.fn().mockRejectedValue({ request: {}, message: 'Network Error' });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    let savePromise!: Promise<unknown>;
    await act(async () => { savePromise = latest!.save(); });
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await act(async () => { await savePromise; });
    expect(latest!.draftProtection.hasChanges).toBe(true);
    expect(latest!.saveError).toBeTruthy();
    await act(async () => renderer.unmount());
  });

  it('restores an uncertain operation after reload and retries exact content and ID', async () => {
    const storage = createMemoryClassroomDraftStorage();
    setClassroomDraftStorageForTests(storage);
    const uncertainSave = vi.fn().mockRejectedValue({ request: {}, message: 'Network Error' });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: uncertainSave }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    let firstSave!: Promise<unknown>;
    await act(async () => { firstSave = latest!.save(); });
    await vi.waitFor(() => expect(uncertainSave).toHaveBeenCalledTimes(1));
    await act(async () => { await firstSave; });
    const firstPayload = uncertainSave.mock.calls[0][0] as BulkAttendanceData;
    expect(latest!.draftProtection.hasPendingOperation).toBe(true);
    await act(async () => renderer.unmount());

    latest = null;
    const retrySave = vi.fn().mockResolvedValue(successfulResponse);
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: retrySave }));
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(latest!.draftProtection.hasPendingOperation).toBe(true));
    let retryPromise!: Promise<unknown>;
    await act(async () => { retryPromise = latest!.save(); });
    await vi.waitFor(() => expect(retrySave).toHaveBeenCalledTimes(1));
    await act(async () => { await retryPromise; });

    expect(retrySave).toHaveBeenCalledTimes(1);
    expect(retrySave.mock.calls[0][0]).toEqual(firstPayload);
    await act(async () => renderer.unmount());
  });

  it('keeps the exact operation pending after an ambiguous server failure', async () => {
    const serverFailure = vi.fn().mockRejectedValue({
      response: { status: 503, data: { error: { code: 'service_unavailable' } } },
    });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: serverFailure }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    let firstSave!: Promise<unknown>;
    await act(async () => { firstSave = latest!.save(); });
    await vi.waitFor(() => expect(serverFailure).toHaveBeenCalledTimes(1));
    await act(async () => { await firstSave; });
    const firstPayload = serverFailure.mock.calls[0][0] as BulkAttendanceData;
    expect(latest!.draftProtection.hasPendingOperation).toBe(true);

    let retry!: Promise<unknown>;
    await act(async () => { retry = latest!.save(); });
    await vi.waitFor(() => expect(serverFailure).toHaveBeenCalledTimes(2));
    await act(async () => { await retry; });
    expect(serverFailure.mock.calls[1][0]).toEqual(firstPayload);
    await act(async () => renderer.unmount());
  });

  it('resolves an uncertain snapshot after roster removal without live-draft validation', async () => {
    const uncertain = vi.fn().mockRejectedValue({ request: {}, message: 'Network Error' });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: uncertain }));
      await Promise.resolve();
    });
    await act(async () => latest!.markAll('PRESENT'));
    await act(async () => { await latest!.save(); });
    const exact = uncertain.mock.calls[0][0] as BulkAttendanceData;
    await act(async () => latest!.updateNotes(2, 'Newer note for removed learner'));
    const resolved = vi.fn().mockResolvedValue(successfulResponse);
    await act(async () => {
      renderer.update(createElement(Consumer, {
        currentRecords: [records[0]], onSave: resolved, readOnly: true,
      }));
    });
    expect(latest!.draftProtection.hasConflicts).toBe(true);
    await act(async () => { await latest!.draftProtection.resolvePendingOperation(); });
    expect(resolved).toHaveBeenCalledWith(exact);
    expect(latest!.draftProtection.hasPendingOperation).toBe(false);
    expect(latest!.draftProtection.hasChanges).toBe(true);
    await act(async () => latest!.draftProtection.discard());
    expect(latest!.draftProtection.hasChanges).toBe(false);
    await act(async () => renderer.unmount());
  });

  it('confirms persistence again before every retry and sends only after storage recovers', async () => {
    const memory = createMemoryClassroomDraftStorage();
    let storageAvailable = false;
    setClassroomDraftStorageForTests({
      ...memory,
      save: async (...args) => {
        if (!storageAvailable) throw new Error('Device storage failed.');
        return memory.save(...args);
      },
    });
    const onSave = vi.fn().mockResolvedValue(successfulResponse);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave }));
      await Promise.resolve();
    });
    await act(async () => latest!.markAll('PRESENT'));
    await act(async () => { await latest!.save(); });
    await act(async () => { await latest!.save(); });
    expect(onSave).not.toHaveBeenCalled();
    expect(latest!.draftProtection.hasPendingOperation).toBe(true);

    storageAvailable = true;
    await act(async () => { await latest!.save(); });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].attendance_records).toEqual([
      { student_id: 1, status: 'PRESENT', notes: '' },
      { student_id: 2, status: 'PRESENT', notes: '' },
    ]);
    await act(async () => renderer.unmount());
  });

  it('retires a denied pending operation without erasing the editable draft', async () => {
    const denied = vi.fn().mockRejectedValue({
      response: { status: 403, data: { error: { code: 'permission_denied' } } },
    });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: denied }));
      await Promise.resolve();
    });
    await act(async () => latest!.markAll('PRESENT'));
    await act(async () => { await latest!.save(); });

    expect(denied).toHaveBeenCalledTimes(1);
    expect(latest!.draftProtection.hasPendingOperation).toBe(false);
    expect(latest!.draftProtection.hasChanges).toBe(true);
    expect(latest!.draft[1].status).toBe('PRESENT');
    await act(async () => renderer.unmount());
  });

  it('creates a new operation ID for materially changed content', async () => {
    const onSave = vi.fn().mockResolvedValue(successfulResponse);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    let firstSave!: Promise<unknown>;
    await act(async () => { firstSave = latest!.save(); });
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await act(async () => { await firstSave; });
    const firstPayload = onSave.mock.calls[0][0] as BulkAttendanceData;

    const acceptedRecords = records.map((record) => ({ ...record, status: 'PRESENT' }));
    await act(async () => {
      renderer.update(createElement(Consumer, {
        currentRecords: acceptedRecords,
        onSave,
        attendanceRevision: 1,
      }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.updateNotes(1, 'Changed after the first save');
      await Promise.resolve();
    });
    let secondSave!: Promise<unknown>;
    await act(async () => { secondSave = latest!.save(); });
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    await act(async () => { await secondSave; });
    const secondPayload = onSave.mock.calls[1][0] as BulkAttendanceData;

    expect(secondPayload.operation_id).not.toBe(firstPayload.operation_id);
    expect(secondPayload.expected_revision).toBe(1);
    expect(secondPayload.attendance_records).not.toEqual(firstPayload.attendance_records);
    await act(async () => renderer.unmount());
  });

  it('retains and reconciles the draft after a stale revision response', async () => {
    const staleError = {
      response: {
        status: 409,
        data: { error: { code: 'attendance_revision_conflict' } },
      },
    };
    const onSave = vi.fn().mockRejectedValue(staleError);
    const onRefresh = vi.fn().mockResolvedValue(null);
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave, onRefresh }));
      await Promise.resolve();
    });
    await act(async () => {
      latest!.markAll('PRESENT');
      await Promise.resolve();
    });
    let staleSave!: Promise<unknown>;
    await act(async () => { staleSave = latest!.save(); });
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await act(async () => { await staleSave; });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(latest!.draftProtection.hasPendingOperation).toBe(false);

    await act(async () => {
      renderer.update(createElement(Consumer, {
        currentRecords: [{ ...records[0], status: 'LATE' }, records[1]],
        onSave,
        onRefresh,
        attendanceRevision: 1,
      }));
      await Promise.resolve();
    });
    expect(latest!.draft[1].status).toBe('PRESENT');
    expect(latest!.draft[2].status).toBe('PRESENT');
    expect(latest!.draftProtection.hasConflicts).toBe(true);
    await act(async () => renderer.unmount());
  });
});
