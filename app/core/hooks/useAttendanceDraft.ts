// ============================================================================
// app/core/hooks/useAttendanceDraft.ts
//
// Owns the local attendance draft state for a session.
// Handles per-student status/notes edits and bulk mark-all operations.
// Submits via useSessionDetail.markAttendance — no direct API calls.
// ============================================================================

import { useState, useEffect, useMemo, useCallback } from 'react';
import type { AttendanceRecord } from '@/app/core/types/session';
import type { ApiError } from '@/app/core/types/errors';
import { resolveErrorMessage } from '@/app/core/types/errors';
import {
    reconcileDraft,
    setDraftField,
    useClassroomDraft,
    type ClassroomDraftPayload,
} from '@/app/core/drafts/classroomDraft';

export interface AttendanceDraftEntry {
    status: string;
    notes: string;
}

export type AttendanceDraft = Record<number, AttendanceDraftEntry>;

interface UseAttendanceDraftProps {
    records: AttendanceRecord[];
    onSave: (payload: { attendance_records: { student_id: number; status: string; notes: string }[] }) => Promise<unknown>;
    readOnly?: boolean;
    userId: number | null;
    organizationId: number | null;
    sessionId: number;
    workspaceGeneration: number;
}

const ATTENDANCE_STATUSES = new Set(['', 'PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'SICK']);

function validateAttendancePayload(payload: ClassroomDraftPayload): boolean {
    return Object.values(payload.rows).every((fields) => Object.entries(fields).every(([field, change]) => {
        if (field === 'status') {
            return typeof change.base === 'string'
                && typeof change.local === 'string'
                && ATTENDANCE_STATUSES.has(change.base)
                && ATTENDANCE_STATUSES.has(change.local);
        }
        return field === 'notes' && typeof change.base === 'string' && typeof change.local === 'string';
    }));
}

export function useAttendanceDraft({
    records,
    onSave,
    readOnly = false,
    userId,
    organizationId,
    sessionId,
    workspaceGeneration,
}: UseAttendanceDraftProps) {
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const scope = userId && organizationId && sessionId
        ? { userId, organizationId, domain: 'attendance' as const, recordId: sessionId }
        : null;
    const protection = useClassroomDraft({
        scope,
        enabled: Boolean(scope),
        workspaceGeneration,
        validate: validateAttendancePayload,
    });
    const updateProtectedPayload = protection.updatePayload;
    const recordsByStudent = useMemo(
        () => new Map(records.map((record) => [record.student, record])),
        [records]
    );
    const draft = useMemo(() => Object.fromEntries(records.map((record) => {
        const fields = protection.payload.rows[String(record.student)];
        return [record.student, {
            status: (fields?.status?.local as string | undefined) ?? record.status ?? '',
            notes: (fields?.notes?.local as string | undefined) ?? record.notes ?? '',
        }];
    })), [protection.payload.rows, records]);
    const unmarkedLearners = useMemo(
        () => records.filter((record) => !draft[record.student]?.status),
        [draft, records]
    );
    const isComplete = unmarkedLearners.length === 0;

    useEffect(() => {
        updateProtectedPayload((current) => reconcileDraft(current, {
            rowExists: (studentId) => recordsByStudent.has(studentId),
            fieldIsValid: (_studentId, field) => field === 'status' || field === 'notes',
            serverValue: (studentId, field) => {
                const record = recordsByStudent.get(studentId);
                return field === 'status' ? (record?.status ?? '') : (record?.notes ?? '');
            },
        }));
    }, [recordsByStudent, updateProtectedPayload]);

    const updateField = useCallback((studentId: number, field: 'status' | 'notes', value: string) => {
        const record = recordsByStudent.get(studentId);
        if (!record || readOnly) return;
        const base = field === 'status' ? (record.status ?? '') : (record.notes ?? '');
        updateProtectedPayload((current) => setDraftField(current, studentId, field, base, value));
    }, [readOnly, recordsByStudent, updateProtectedPayload]);

    const updateStatus = (studentId: number, status: string) => updateField(studentId, 'status', status);

    const updateNotes = (studentId: number, notes: string) => updateField(studentId, 'notes', notes);

    const markAll = (status: string) => {
        if (readOnly) return;
        updateProtectedPayload((current) => {
            let next = current;
            records.forEach((record) => {
                next = setDraftField(next, record.student, 'status', record.status ?? '', status);
            });
            return next;
        });
    };

    const save = async (): Promise<{ ok: true } | { ok: false; error: string }> => {
        if (readOnly) return { ok: false, error: 'Attendance is read-only.' };
        if (!isComplete) {
            const names = unmarkedLearners
                .slice(0, 5)
                .map((record) => record.student_name)
                .filter(Boolean)
                .join(', ');
            const message = names
                ? `Mark attendance for every learner. Unmarked: ${names}${unmarkedLearners.length > 5 ? ', …' : ''}.`
                : 'Mark attendance for every learner before continuing.';
            setSaveError(message);
            return { ok: false, error: message };
        }
        if (protection.hasConflicts) {
            const message = 'Resolve changed or removed learner rows before saving attendance.';
            setSaveError(message);
            return { ok: false, error: message };
        }
        setSaving(true);
        setSaveError(null);
        const submitted = protection.snapshot();
        try {
            const payload = records.map((record) => ({
                student_id: record.student,
                status: draft[record.student]?.status ?? '',
                notes: draft[record.student]?.notes ?? '',
            }));
            await onSave({ attendance_records: payload });
            protection.acknowledge(submitted);
            return { ok: true };
        } catch (err) {
            const message = resolveErrorMessage(
                err as ApiError,
                'Failed to save attendance.',
            );
            setSaveError(message);
            return { ok: false, error: message };
        } finally {
            setSaving(false);
        }
    };

    return {
        draft,
        saving,
        saveError,
        isComplete,
        unmarkedLearners,
        dismissError: () => setSaveError(null),
        updateStatus,
        updateNotes,
        markAll,
        save,
        draftProtection: {
            state: protection.storageState,
            message: protection.storageMessage,
            hasChanges: protection.hasChanges,
            hasConflicts: protection.hasConflicts,
            durablyPersisted: protection.durablyPersisted,
            discard: protection.discard,
            keepLocal: protection.keepLocal,
        },
    };
}
