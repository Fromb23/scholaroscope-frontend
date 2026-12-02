// ============================================================================
// app/core/hooks/useCohortStudents.ts
//
// Owns cohort placement data and mutations backed by active StudentCohortEnrollment.
// ============================================================================

import { useQuery } from '@tanstack/react-query';
import { cohortAPI } from '@/app/core/api/academic';
import { academicKeys } from '@/app/core/lib/queryKeys';

export interface EnrolledStudent {
    id: number;
    admission_number: string;
    full_name: string;
    enrollment_id: number;
    enrollment_type: string;
    enrolled_date: string;
    is_primary_cohort: boolean;
    email: string;
    phone: string;
}

export interface AvailableStudent {
    id: number;
    admission_number: string;
    full_name: string;
    primary_cohort_name?: string;
    email: string;
}

interface EnrolledStudentsPayload {
    cohort_name: string;
    students: EnrolledStudent[];
}

function normalizeEnrolledStudents(data: unknown): EnrolledStudentsPayload {
    if (Array.isArray(data)) {
        return { cohort_name: '', students: data as EnrolledStudent[] };
    }

    if (data && typeof data === 'object') {
        const payload = data as {
            cohort_name?: string;
            enrolled_students?: EnrolledStudent[];
            results?: EnrolledStudent[];
        };

        return {
            cohort_name: payload.cohort_name ?? '',
            students: payload.enrolled_students ?? payload.results ?? [],
        };
    }

    return { cohort_name: '', students: [] };
}

export function useCohortEnrolledStudents(cohortId: number) {
    const enabled = Number.isFinite(cohortId) && cohortId > 0;

    return useQuery<EnrolledStudentsPayload, Error>({
        queryKey: academicKeys.cohorts.enrolledStudents(cohortId),
        queryFn: async () => normalizeEnrolledStudents(
            await cohortAPI.getEnrolledStudents(cohortId)
        ),
        enabled,
        staleTime: 30_000,
    });
}
