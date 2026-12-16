'use client';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/app/context/AuthContext';
import { schemesAPI } from '@/app/core/api/schemes';
import { lessonPlanAPI } from '@/app/core/api/lessonPlans';
import { useProtectedCommand } from './useProtectedCommand';
import { subscribeToLessonPlanDataChanged, emitLessonPlanDataChanged } from '@/app/core/lib/lessonPlanEvents';
import type { LessonPlanCreatePayload } from '@/app/core/types/lessonPlans';

export function useSchemePreparation(entry: number | null, application: number | null) {
    const { user, activeOrg, workspaceGeneration } = useAuth();
    const query = useQuery({
        queryKey: ['scheme-preparation', activeOrg?.id, user?.id, workspaceGeneration, entry, application],
        enabled: Boolean(entry && application && activeOrg?.id && user?.id),
        queryFn: () => schemesAPI.getPreparationContext(entry!, application!),
        staleTime: 0,
    });
    const { refetch } = query;
    useEffect(() => subscribeToLessonPlanDataChanged(() => { if (entry && application) void refetch(); }), [entry, application, refetch]);
    return query;
}

export function usePreparationEntries(scheme: number | null, application: number | null) {
    const { user, activeOrg, workspaceGeneration } = useAuth();
    return useQuery({
        queryKey: ['preparation-entries', activeOrg?.id, user?.id, workspaceGeneration, scheme, application],
        enabled: Boolean(scheme && application && activeOrg?.id && user?.id),
        queryFn: () => schemesAPI.getScheme(scheme!, String(application!)),
        staleTime: 0,
    });
}

export function useCreateSchemePreparation(entry: number | null, application: number | null) {
    return useProtectedCommand({
        domain: 'scheme-lesson', recordId: application ? `${entry ?? "automatic"}:${application}` : null,
        execute: async (payload: LessonPlanCreatePayload & { operation_id: string; expected_revision: number }) => {
            const plan = await lessonPlanAPI.create(payload);
            emitLessonPlanDataChanged();
            return plan;
        },
    });
}

export function usePreparationTerms(cohortSubject: number | null) {
    const { user, activeOrg, workspaceGeneration } = useAuth();
    return useQuery({
        queryKey: ['preparation-terms', activeOrg?.id, user?.id, workspaceGeneration, cohortSubject],
        enabled: Boolean(cohortSubject && activeOrg?.id && user?.id),
        queryFn: () => schemesAPI.getPlanningTerms(cohortSubject!),
    });
}
