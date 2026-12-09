'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cbcReportPolicyAPI } from '@/app/plugins/cbc/api/reportPolicies';
import { useProtectedCommand } from '@/app/core/hooks/useProtectedCommand';
import { cbcKeys } from '@/app/plugins/cbc/lib/queryKeys';
import type {
    CbcReportPolicy,
    CbcReportPolicyFilters,
    CbcReportPolicyPayload,
    CbcTermPolicyCoverage,
} from '@/app/plugins/cbc/types/reportPolicy';

export function useCbcReportPolicies(
    filters?: CbcReportPolicyFilters,
    options?: {
        enabled?: boolean;
    },
) {
    const queryClient = useQueryClient();
    const enabled = options?.enabled ?? true;

    const query = useQuery<CbcReportPolicy[]>({
        queryKey: cbcKeys.reportPolicies.list(filters),
        queryFn: () => cbcReportPolicyAPI.getAll(filters),
        enabled,
        staleTime: 60 * 1000,
    });

    const createMutation = useMutation({
        mutationFn: (payload: CbcReportPolicyPayload) => cbcReportPolicyAPI.create(payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: cbcKeys.reportPolicies.all });
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, payload }: { id: number; payload: Partial<CbcReportPolicyPayload> }) =>
            cbcReportPolicyAPI.update(id, payload),
        onSuccess: async (policy) => {
            queryClient.setQueryData(cbcKeys.reportPolicies.detail(policy.id), policy);
            await queryClient.invalidateQueries({ queryKey: cbcKeys.reportPolicies.all });
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => cbcReportPolicyAPI.delete(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: cbcKeys.reportPolicies.all });
        },
    });

    return {
        policies: query.data ?? [],
        loading: query.isLoading,
        error: query.error ?? null,
        refetch: query.refetch,
        createPolicy: (payload: CbcReportPolicyPayload) => createMutation.mutateAsync(payload),
        updatePolicy: (id: number, payload: Partial<CbcReportPolicyPayload>) =>
            updateMutation.mutateAsync({ id, payload }),
        deletePolicy: (id: number) => deleteMutation.mutateAsync(id),
        saving: createMutation.isPending || updateMutation.isPending,
        deleting: deleteMutation.isPending,
    };
}

export function useCbcReportPolicy(
    id: number | null,
    options?: {
        enabled?: boolean;
    },
) {
    const enabled = options?.enabled ?? true;
    const query = useQuery<CbcReportPolicy>({
        queryKey: cbcKeys.reportPolicies.detail(id ?? 0),
        queryFn: () => cbcReportPolicyAPI.getById(id!),
        enabled: enabled && id !== null,
        staleTime: 60 * 1000,
    });

    return {
        policy: query.data ?? null,
        loading: query.isLoading,
        error: query.error ?? null,
        refetch: query.refetch,
    };
}

export function useCbcTermPolicyPlan(
    termId: number | null,
    options?: {
        enabled?: boolean;
    },
) {
    const queryClient = useQueryClient();
    const enabled = options?.enabled ?? true;

    const query = useQuery<CbcTermPolicyCoverage>({
        queryKey: cbcKeys.reportPolicies.termPlan(termId),
        queryFn: () => cbcReportPolicyAPI.getTermPlan(termId!),
        enabled: enabled && termId !== null,
        staleTime: 60 * 1000,
    });

    type TermPlanCommand = {
        operation_id: string;
        expected_revision: number;
        term_id: number;
        selected_policy_ids?: number[];
        use_all_active_policies?: boolean;
        status?: 'DRAFT' | 'ACTIVE' | 'FROZEN';
    };
    const protectedPlan = useProtectedCommand<TermPlanCommand, CbcTermPolicyCoverage>({
        domain: 'cbc-term-policy-plan', recordId: termId,
        execute: command => cbcReportPolicyAPI.saveTermPlan(command),
    });

    const saveMutation = useMutation({
        mutationFn: (payload: {
            term_id: number;
            selected_policy_ids?: number[];
            use_all_active_policies?: boolean;
            status?: 'DRAFT' | 'ACTIVE' | 'FROZEN';
        }) => {
            if (protectedPlan.hasPendingOperation) {
                throw new Error('Recover the pending term policy plan before saving another selection.');
            }
            return protectedPlan.submit(operation_id => ({
                ...payload, operation_id,
                expected_revision: query.data?.plan?.revision ?? 0,
            }));
        },
        onSuccess: async (coverage) => {
            queryClient.setQueryData(cbcKeys.reportPolicies.termPlan(coverage.term?.id ?? coverage.term_id ?? null), coverage);
            await queryClient.invalidateQueries({ queryKey: cbcKeys.reportPolicies.all });
        },
    });

    return {
        coverage: query.data ?? null,
        loading: query.isLoading,
        error: query.error ?? null,
        refetch: query.refetch,
        savePlan: saveMutation.mutateAsync,
        saving: saveMutation.isPending,
        pendingPlan: protectedPlan.hasPendingOperation,
        recoverPlan: async () => {
            const coverage = await protectedPlan.resolvePendingOperation();
            if (coverage) {
                queryClient.setQueryData(cbcKeys.reportPolicies.termPlan(termId), coverage);
                await queryClient.invalidateQueries({ queryKey: cbcKeys.reportPolicies.all });
            }
            return coverage;
        },
    };
}
