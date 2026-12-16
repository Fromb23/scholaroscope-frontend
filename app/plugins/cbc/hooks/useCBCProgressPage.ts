import { useAcademicOptionScope } from '@/app/core/hooks/useAcademicOptionScope';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
    useStrandsByCurriculum,
} from '@/app/plugins/cbc/hooks/useCBC';
import { useCBCContext } from '@/app/plugins/cbc/context/CBCContext';
import { useCohorts, useSubjects } from '@/app/core/hooks/useAcademic';
import { useResolvedCBCInstructorContext } from '@/app/plugins/cbc/hooks/useCBCInstructorContext';
import { matchesCBCStrandToSubjectSelection } from '@/app/plugins/cbc/lib/visibility';
import type { Subject } from '@/app/core/types/academic';

type StrandLike = {
    id: number;
    code: string;
    name: string;
    sequence?: number | null;
    subject?: number | null;
    subject_org_id?: number | null;
    subject_profile_id?: number | null;
    subject_name?: string | null;
    subject_level?: string | null;
    is_assigned?: boolean;
    sub_strands?: Array<{ outcomes_count?: number | null }>;
    sub_strands_count?: number | null;
};

function getSubStrandCount(strand: StrandLike) {
    const explicitCount = strand.sub_strands_count ?? 0;
    const nestedCount = strand.sub_strands?.length ?? 0;

    return Math.max(explicitCount, nestedCount);
}

function getOutcomeCount(strand: StrandLike) {
    return strand.sub_strands?.reduce(
        (sum, subStrand) => sum + (subStrand.outcomes_count ?? 0),
        0
    ) ?? 0;
}

export function useCBCProgressPage() {
    const [selectedSubjectFilterId, setSelectedSubjectFilterId] = useState<number | null>(null);
    const searchParams = useSearchParams();
    const requestedCohortSubjectId = useMemo(() => {
        const value = Number(searchParams.get('cohort_subject_id') ?? '');
        return Number.isFinite(value) && value > 0 ? value : null;
    }, [searchParams]);

    const {
        selectedCurriculumId,
        setSelectedCohort,
        setSelectedSubject,
        selectedCohortId,
        selectedSubjectId,
        isAdmin,
        curriculumLoading,
    } = useCBCContext();

    const { cohorts = [], loading: cohortsLoading } = useCohorts(
        { ...useAcademicOptionScope('browse'), curriculum: selectedCurriculumId ?? undefined },
        { enabled: isAdmin }
    );

    const { subjects: adminSubjects = [], loading: subjectsLoading } = useSubjects(
        selectedCurriculumId ?? undefined,
        { enabled: isAdmin }
    );

    const instructorContext = useResolvedCBCInstructorContext({
        selectedCurriculumId,
        requestedCohortId: selectedCohortId,
        requestedSubjectId: selectedSubjectFilterId,
        requestedCohortSubjectId,
    });

    const {
        assignedCohorts,
        effectiveCohortId,
        effectiveCohort,
        subjectSelections: instructorSubjectSelections,
        subjectOptions: instructorSubjectOptions,
        selectedSubjectId: selectedVisibleSubjectId,
        selectedSelection: resolvedInstructorSubjectSelection,
        selectedProfileIds,
        invalidRequestedCohortSubject,
        hasVisibleProfiles,
        isLoading: instructorContextLoading,
        error: instructorContextError,
        refetch: refetchInstructorContext,
    } = instructorContext;
    const effectiveCohortIdForContext = isAdmin ? selectedCohortId : effectiveCohortId;
    const effectiveCohortForContext = isAdmin
        ? cohorts.find(cohort => cohort.id === selectedCohortId) ?? null
        : effectiveCohort;
    const effectiveSubjectId = isAdmin ? selectedSubjectId : selectedVisibleSubjectId;

    const {
        data: strandSource = [],
        isLoading: strandsLoading,
        error: strandsError,
        refetch: refetchStrands,
    } = useStrandsByCurriculum(selectedCurriculumId, {
        authority_mode: isAdmin ? 'supervision' : 'teaching',
        cohort: effectiveCohortIdForContext ?? undefined,
        subject_profile: !isAdmin && selectedProfileIds.length === 1
            ? selectedProfileIds[0]
            : undefined,
    });

    useEffect(() => {
        if (
            !isAdmin
            && !instructorContextLoading
            && selectedCohortId !== null
            && !assignedCohorts.some(cohort => cohort.id === selectedCohortId)
        ) {
            setSelectedCohort(null);
        }
    }, [assignedCohorts, instructorContextLoading, isAdmin, selectedCohortId, setSelectedCohort]);

    const subjectsForCurriculum = useMemo(() => {
        if (!selectedCurriculumId) return [];

        if (!isAdmin) {
            return instructorSubjectOptions;
        }

        const subjectIdsWithStrands = new Set(
            strandSource
                .filter(strand => getSubStrandCount(strand) > 0)
                .map(strand => strand.subject_org_id)
                .filter((value): value is number => value !== null && value !== undefined)
        );

        return adminSubjects.filter((subject: Subject) => subjectIdsWithStrands.has(subject.id));
    }, [
        adminSubjects,
        instructorSubjectOptions,
        isAdmin,
        selectedCurriculumId,
        strandSource,
    ]);

    const visibleStrands = useMemo(() => {
        const withContent = strandSource.filter(strand => getSubStrandCount(strand) > 0);

        if (!isAdmin) {
            if (invalidRequestedCohortSubject) {
                return [];
            }
            if (!resolvedInstructorSubjectSelection) {
                return withContent;
            }

            return withContent.filter(strand => (
                matchesCBCStrandToSubjectSelection(strand, resolvedInstructorSubjectSelection)
            ));
        }

        if (effectiveSubjectId === null) {
            return withContent;
        }

        return withContent.filter(strand => strand.subject_org_id === effectiveSubjectId);
    }, [
        isAdmin,
        invalidRequestedCohortSubject,
        resolvedInstructorSubjectSelection,
        effectiveSubjectId,
        strandSource,
    ]);

    const resolvedSubject = useMemo(
        () => subjectsForCurriculum.find(subject => subject.id === effectiveSubjectId)
            ?? (subjectsForCurriculum.length === 1 ? subjectsForCurriculum[0] : null),
        [effectiveSubjectId, subjectsForCurriculum]
    );

    const stats = useMemo(
        () => ({
            strands: visibleStrands.length,
            subStrands: visibleStrands.reduce(
                (sum, strand) => sum + getSubStrandCount(strand),
                0
            ),
            outcomes: visibleStrands.reduce(
                (sum, strand) => sum + getOutcomeCount(strand),
                0
            ),
            subjects: isAdmin
                ? new Set(
                    visibleStrands
                        .map(strand => strand.subject_org_id)
                        .filter((value): value is number => value !== null && value !== undefined)
                ).size
                : new Set(
                    instructorSubjectSelections.flatMap(
                        selection => selection.subject_profile_ids ?? []
                    )
                ).size,
        }),
        [instructorSubjectSelections, isAdmin, visibleStrands]
    );

    const isLoading = isAdmin
        ? curriculumLoading || cohortsLoading || subjectsLoading || strandsLoading
        : curriculumLoading || instructorContextLoading || strandsLoading;
    const error = isAdmin ? strandsError : (instructorContextError ?? strandsError);

    const refetch = () => {
        if (!isAdmin) refetchInstructorContext();
        refetchStrands();
    };

    const handleCohortChange = (cohortId: number | null) => {
        setSelectedCohort(cohortId);
        if (isAdmin) {
            setSelectedSubject(null);
            setSelectedSubjectFilterId(null);
        }
    };

    return {
        selectedCurriculumId,
        selectedSubjectFilterId: effectiveSubjectId,
        setSelectedSubjectFilterId: isAdmin ? setSelectedSubject : setSelectedSubjectFilterId,
        isAdmin,
        cohorts,
        assignedCohorts,
        effectiveCohortId: effectiveCohortIdForContext,
        effectiveCohort: effectiveCohortForContext,
        instructorSubjectSelections,
        subjectsForCurriculum,
        resolvedSubject,
        resolvedInstructorSubjectSelection,
        visibleStrands,
        stats,
        hasVisibleProfiles,
        isLoading,
        error,
        refetch,
        handleCohortChange,
    };
}
