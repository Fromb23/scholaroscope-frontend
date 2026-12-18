import type { SchemeListQueryParams, SchemeOfWork } from '@/app/core/types/schemes';

// Match authorized application associations, never legacy origin metadata.
// Usage partitioning remains the backend's responsibility.
export function matchesSchemeClass(
  scheme: SchemeOfWork,
  cohort: string,
  cohortSubject: string,
  usage: SchemeListQueryParams['usage'] = 'active',
): boolean {
  if (!cohort && !cohortSubject) return true;
  return scheme.applications.some((item) =>
    (usage !== 'active' || item.status === 'ACTIVE') &&
    (!cohort || String(item.cohort) === cohort) &&
    (!cohortSubject || String(item.cohort_subject) === cohortSubject),
  );
}
