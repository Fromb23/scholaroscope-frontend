import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { readAcademicFilters, updateAcademicFilters } from '@/app/core/lib/academicFilterState';

type FilterValue = string | number | null;
type FilterState = Record<string, FilterValue>;

export function usePersistedFilters<T extends FilterState>(
    basePath: string,
    defaults: T,
    options?: { numericKeys?: Array<keyof T>; staleKeys?: string[] }
): [T, (updates: Partial<T>) => void, string] {
    const router = useRouter();
    const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
    const identity = JSON.stringify([activeOrg?.id, user?.id, activeOperatingContext, workspaceGeneration, basePath]);
    const searchParams = useSearchParams();
    const numericKeys = new Set<string>((options?.numericKeys ?? []).map(String));
    const staleKeys = useMemo(() => options?.staleKeys ?? [], [options?.staleKeys]);
    const staleKeysSignature = staleKeys.join('|');

    const [snapshot, setSnapshot] = useState(() => ({
        identity, value: readAcademicFilters(defaults, searchParams, [...numericKeys]),
    }));
    const filters = snapshot.identity === identity ? snapshot.value : defaults;
    useEffect(() => {
        if (snapshot.identity !== identity) setSnapshot({ identity, value: { ...defaults } });
    }, [identity, snapshot.identity, defaults]);

    useEffect(() => {
        if (snapshot.identity !== identity) return;
        const params = new URLSearchParams(searchParams.toString());
        staleKeys.forEach((key) => params.delete(key));
        for (const key in filters) {
            const val = filters[key];
            if (val !== null && val !== undefined && val !== '') {
                params.set(key, String(val));
            } else {
                params.delete(key);
            }
        }
        const nextQuery = params.toString();
        const currentQuery = searchParams.toString();
        if (nextQuery === currentQuery) {
            return;
        }
        router.replace(nextQuery ? `${basePath}?${nextQuery}` : basePath, { scroll: false });
    }, [basePath, filters, identity, snapshot.identity, router, searchParams, staleKeys, staleKeysSignature]);

    const updateFilters = (updates: Partial<T>) => {
        setSnapshot(previous => ({ identity, value: updateAcademicFilters(previous.identity === identity ? previous.value : defaults, updates, defaults) }));
    };

    const backUrl = encodeURIComponent(
        Object.entries(filters)
            .filter(([, v]) => v !== null && v !== '')
            .map(([k, v]) => `${k}=${v}`)
            .join('&')
    );

    return [filters, updateFilters, backUrl];
}
