'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/app/context/AuthContext';
import { useCohorts, useCohortSubjects } from '@/app/core/hooks/useAcademic';
import { academicOptionScope, type AcademicSelectionIntent } from '@/app/core/lib/academicScope';

/** Navigation scope only. The server owns readiness and write authority. */
export function useAcademicOptionScope(intent: AcademicSelectionIntent) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { activeOrg, user, activeOperatingContext, workspaceGeneration } = useAuth();
  const scope = academicOptionScope(params, intent);
  const requestedCohort = Number(params.get('cohort') ?? params.get('cohort_id')) || undefined;
  const requestedSubject = Number(params.get('cohort_subject') ?? params.get('cohort_subject_id')) || undefined;
  const options = useCohorts(scope, { enabled: Boolean(requestedCohort) });
  const subjects = useCohortSubjects(requestedCohort);
  const identity = JSON.stringify([activeOrg?.id, user?.id, activeOperatingContext, workspaceGeneration]);
  const previous = useRef({ identity, scope });
  useEffect(() => {
    const old = previous.current;
    previous.current = { identity, scope };
    const next = new URLSearchParams(params.toString());
    if (old.identity !== identity) {
      ['curriculum', 'curriculum_id', 'academic_year', 'academic_year_id', 'academicYear', 'year', 'term', 'term_id', 'cohort', 'cohort_id', 'subject', 'subject_id', 'cohort_subject', 'cohort_subject_id'].forEach(key => next.delete(key));
    } else if (old.scope.curriculum !== scope.curriculum || old.scope.academic_year !== scope.academic_year || old.scope.term !== scope.term) {
      if (old.scope.term === scope.term) ['term', 'term_id'].forEach(key => next.delete(key));
      ['cohort', 'cohort_id', 'subject', 'subject_id', 'cohort_subject', 'cohort_subject_id'].forEach(key => next.delete(key));
    }
    if (next.toString() !== params.toString()) router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false });
  }, [identity, params, pathname, router, scope]);
  useEffect(() => {
    if (!activeOrg || !user || !requestedCohort || options.loading || options.error) return;
    const next = new URLSearchParams(params.toString());
    if (!options.cohorts.some(cohort => cohort.id === requestedCohort)) {
      ['cohort', 'cohort_id', 'subject', 'subject_id', 'cohort_subject', 'cohort_subject_id'].forEach(key => next.delete(key));
    } else if (requestedSubject && !subjects.loading && !subjects.error
      && !subjects.cohortSubjects.some(subject => subject.id === requestedSubject)) {
      ['cohort_subject', 'cohort_subject_id'].forEach(key => next.delete(key));
    }
    if (next.toString() !== params.toString()) router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false });
  }, [activeOrg, user, options.cohorts, options.error, options.loading, params, pathname, requestedCohort, requestedSubject, router, subjects.cohortSubjects, subjects.error, subjects.loading]);
  return scope;
}
