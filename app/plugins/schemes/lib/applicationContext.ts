import type { SchemeApplication, SchemeOfWork } from '@/app/core/types/schemes';

// Discovery scope deliberately has no input to this navigation decision.
export function schemeApplicationMode(scheme: Pick<SchemeOfWork, 'is_historical' | 'archived_at'>, application: Pick<SchemeApplication, 'status'>): 'active' | 'historical' {
  return application.status === 'ACTIVE' && !scheme.is_historical && !scheme.archived_at ? 'active' : 'historical';
}

// Navigation context only. The server independently authorizes every action.
export function selectSchemeApplication(scheme: SchemeOfWork | null, applicationId: string | null, historical: boolean, classSubjectId?: string | null) {
  const applications = (scheme?.applications ?? []).filter((item) => historical || (scheme && schemeApplicationMode(scheme, item) === 'active'));
  if (applicationId !== null) return applications.find((item) => item.id === Number(applicationId));
  if (historical) return undefined;
  const candidates = classSubjectId ? applications.filter((item) => String(item.cohort_subject) === classSubjectId) : applications;
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function schemeApplicationHref(scheme: SchemeOfWork, classSubjectId?: string | null) {
  const application = selectSchemeApplication(scheme, null, false, classSubjectId);
  return `/schemes/${scheme.id}${application ? `?application_id=${application.id}&application_mode=active` : ''}`;
}
