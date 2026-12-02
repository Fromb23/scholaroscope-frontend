// ============================================================================
// app/core/hooks/useAttendanceDraft.ts
//
// Owns the local attendance draft state for a session.
// Handles per-student status/notes edits and bulk mark-all operations.
// Submits via useSessionDetail.markAttendance — no direct API calls.
// ============================================================================

import { useState, useEffect, useMemo, useCallback } from 'react';
import type { AttendanceRecord } from '@/app/core/types/session';
import type { BulkAttendanceData, BulkAttendanceResponse } from '@/app/core/types/session';
import type { ApiError } from '@/app/core/types/errors';
import { extractErrorCode, resolveErrorMessage } from '@/app/core/types/errors';
import { createClientMutationId } from '@/app/core/lib/clientMutationId';
import {
    acknowledgeDraft,
    assertExactPendingOperation,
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
    onSave: (payload: BulkAttendanceData) => Promise<BulkAttendanceResponse | null>;
    onRefresh: () => Promise<unknown>;
    attendanceRevision: number | null;
    readOnly?: boolean;
    userId: number | null;
    organizationId: number | null;
    sessionId: number;
    workspaceGeneration: number;
}

const ATTENDANCE_STATUSES = new Set(['', 'PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'SICK']);

function validateAttendancePayload(payload: ClassroomDraftPayload): boolean {
    const rowsValid = Object.values(payload.rows).every((fields) => Object.entries(fields).every(([field, change]) => {
        if (field === 'status') {
            return typeof change.base === 'string'
                && typeof change.local === 'string'
                && ATTENDANCE_STATUSES.has(change.base)
                && ATTENDANCE_STATUSES.has(change.local);
        }
        return field === 'notes' && typeof change.base === 'string' && typeof change.local === 'string';
    }));
    if (!rowsValid || !payload.pendingOperation) return rowsValid;
    const content = payload.pendingOperation.content as Partial<BulkAttendanceData>;
    return content.operation_id === payload.pendingOperation.operationId
        && content.expected_revision === payload.pendingOperation.expectedRevision
        && Array.isArray(content.attendance_records);
}

export function useAttendanceDraft({
    records,
    onSave,
    onRefresh,
    attendanceRevision,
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

    const buildContent = useCallback((operationId: string, revision: number): BulkAttendanceData => ({
        operation_id: operationId,
        expected_revision: revision,
        attendance_records: records.map((record) => ({
            student_id: record.student,
            status: draft[record.student]?.status ?? '',
            notes: draft[record.student]?.notes ?? '',
        })),
    }), [draft, records]);

    const clearPending = useCallback((operationId: string) => {
        updateProtectedPayload((current) => {
            if (current.pendingOperation?.operationId !== operationId) return current;
            const next = { ...current };
            delete next.pendingOperation;
            return next;
        });
    }, [updateProtectedPayload]);

    const completePending = useCallback((operationId: string, submitted: { localRevision: number; payload: ClassroomDraftPayload }) => {
        updateProtectedPayload((current) => {
            const acknowledged = acknowledgeDraft(current, submitted.payload);
            if (acknowledged.pendingOperation?.operationId !== operationId) return acknowledged;
            const next = { ...acknowledged };
            delete next.pendingOperation;
            return next;
        });
    }, [updateProtectedPayload]);

    const save = async (): Promise<{ ok: true } | { ok: false; error: string }> => {
        const existingPending = protection.payload.pendingOperation;
        // An unresolved operation is historical, immutable request evidence.
        // Resolve it before applying validation to the editable live draft.
        if (!existingPending && readOnly) return { ok: false, error: 'Attendance is read-only.' };
        if (!existingPending && !Number.isInteger(attendanceRevision)) {
            const message = 'Reload this attendance register before saving.';
            setSaveError(message);
            return { ok: false, error: message };
        }
        if (!existingPending && !isComplete) {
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
        if (!existingPending && protection.hasConflicts) {
            const message = 'Resolve changed or removed learner rows before saving attendance.';
            setSaveError(message);
            return { ok: false, error: message };
        }
        setSaving(true);
        setSaveError(null);
        const capturedAuthority = protection.captureAuthority();
        const submitted = existingPending?.submittedDraft ?? protection.snapshot();
        const content = existingPending?.content as BulkAttendanceData | undefined;
        const operationContent = content ?? buildContent(
            createClientMutationId('attendance-register'),
            attendanceRevision as number,
        );

        if (!existingPending) {
            updateProtectedPayload((current) => ({
                ...current,
                pendingOperation: {
                    operationId: operationContent.operation_id,
                    expectedRevision: operationContent.expected_revision,
                    content: operationContent,
                    submittedDraft: submitted,
                    createdAt: new Date().toISOString(),
                },
            }));
        }
        try {
            // Every deliberate network attempt performs a fresh durable CAS
            // write of the exact pending snapshot. In-memory presence and an
            // earlier failed write are never treated as persistence evidence.
            const protectedSnapshot = protection.snapshot();
            assertExactPendingOperation(
                protectedSnapshot,
                operationContent.operation_id,
                operationContent,
            );
            await protection.persistSnapshot(protectedSnapshot);
            const currentContent = buildContent(
                operationContent.operation_id,
                operationContent.expected_revision,
            );
            const changedWhilePending = JSON.stringify(currentContent.attendance_records)
                !== JSON.stringify(operationContent.attendance_records);
            const response = await onSave(operationContent);
            if (!response) throw new Error('Attendance save returned no response.');
            protection.assertCurrentAuthority(capturedAuthority);
            completePending(operationContent.operation_id, submitted);
            try {
                await onRefresh();
            } catch {
                // The mutation is accepted. A refresh failure is separate and
                // the next normal read will reconcile authoritative state.
            }
            if (changedWhilePending) {
                const message = 'The earlier save was confirmed. Newer edits are still protected; review and save them separately.';
                setSaveError(message);
                return { ok: false, error: message };
            }
            return { ok: true };
        } catch (err) {
            const apiError = err as ApiError;
            const errorCode = extractErrorCode(apiError);
            const responseStatus = apiError.response?.status;
            const isDefinitiveRejection = typeof responseStatus === 'number'
                && responseStatus >= 400
                && responseStatus < 500
                && ![408, 425, 429].includes(responseStatus);
            if (errorCode === 'attendance_revision_conflict') {
                clearPending(operationContent.operation_id);
                try {
                    await onRefresh();
                } catch {
                    // The conflict is definitive and the draft remains local. A
                    // later ordinary refresh will run the same reconciliation.
                }
            } else if (isDefinitiveRejection) {
                clearPending(operationContent.operation_id);
            }
            const isStorageFailure = !apiError.response && apiError instanceof Error
                && /protect|storage|workspace changed|pending attendance operation/i.test(apiError.message);
            const message = isStorageFailure
                ? apiError.message
                : resolveErrorMessage(
                apiError,
                isDefinitiveRejection
                    ? 'Attendance was not saved. Review the protected draft and try again.'
                    : 'The save outcome is uncertain. Your exact operation is protected; use Save again to resolve it.',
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
            hasPendingOperation: Boolean(protection.payload.pendingOperation),
            resolvePendingOperation: save,
        },
    };
}
