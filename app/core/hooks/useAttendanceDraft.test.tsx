import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createMemoryClassroomDraftStorage,
  resetClassroomDraftStorageForTests,
  setClassroomDraftStorageForTests,
} from '@/app/core/drafts/classroomDraft';
import { useAttendanceDraft } from './useAttendanceDraft';
import type { AttendanceRecord } from '@/app/core/types/session';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

const records = [
  { student: 1, student_name: 'A Learner', status: '', notes: '' },
  { student: 2, student_name: 'B Learner', status: '', notes: '' },
] as AttendanceRecord[];

type State = ReturnType<typeof useAttendanceDraft>;
let latest: State | null = null;

function Consumer({
  currentRecords,
  onSave,
}: {
  currentRecords: AttendanceRecord[];
  onSave: (payload: { attendance_records: { student_id: number; status: string; notes: string }[] }) => Promise<unknown>;
}) {
  const state = useAttendanceDraft({
    records: currentRecords,
    onSave,
    userId: 4,
    organizationId: 8,
    sessionId: 12,
    workspaceGeneration: 1,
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
      renderer = create(createElement(Consumer, { currentRecords: records, onSave: vi.fn() }));
      await Promise.resolve();
    });
    await act(async () => latest!.updateStatus(1, 'PRESENT'));
    expect(latest!.draft[1].status).toBe('PRESENT');

    await act(async () => {
      renderer.update(createElement(Consumer, {
        currentRecords: [{ ...records[0], status: 'LATE' }, records[1]],
        onSave: vi.fn(),
      }));
    });
    expect(latest!.draft[1].status).toBe('PRESENT');
    expect(latest!.draftProtection.hasConflicts).toBe(true);
    await act(async () => renderer.unmount());
  });

  it('acknowledges the exact save snapshot and keeps edits made in flight', async () => {
    let resolveSave!: () => void;
    const onSave = vi.fn(() => new Promise<void>((resolve) => { resolveSave = resolve; }));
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
    await act(async () => latest!.updateNotes(1, 'Arrived after register'));
    await act(async () => {
      resolveSave();
      await savePromise;
    });
    expect(latest!.draft[1].notes).toBe('Arrived after register');
    expect(latest!.draftProtection.hasChanges).toBe(true);
    expect(onSave).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('does not submit removed roster rows', async () => {
    const onSave = vi.fn().mockResolvedValue({});
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(createElement(Consumer, { currentRecords: records, onSave }));
      await Promise.resolve();
    });
    await act(async () => latest!.markAll('PRESENT'));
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
    await act(async () => latest!.markAll('PRESENT'));
    await act(async () => { await latest!.save(); });
    expect(latest!.draftProtection.hasChanges).toBe(true);
    expect(latest!.saveError).toBeTruthy();
    await act(async () => renderer.unmount());
  });
});
