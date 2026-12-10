import type { SchemeOfWork } from '@/app/core/types/schemes';
export function matchesSchemeClass(
  scheme: SchemeOfWork,
  cohort: string,
  cohortSubject: string,
): boolean {
  if (
    cohort &&
    String(scheme.cohort ?? '') !== cohort &&
    !scheme.applications.some((item) => item.status === 'ACTIVE' && String(item.cohort) === cohort)
  )
    return false;
  if (
    cohortSubject &&
    !scheme.applications.some(
      (item) => item.status === 'ACTIVE' && String(item.cohort_subject) === cohortSubject,
    )
  )
    return false;
  return true;
}
