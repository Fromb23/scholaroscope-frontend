import { parseAppDestination } from '@/app/core/auth/navigation';
import type { AcademicYear, PendingSubjectSetupItem, SubjectCatalogItem } from '@/app/core/types/academic';
export function rolloverReturnUrl(item: PendingSubjectSetupItem, year: AcademicYear, org?: number, actor?: number) {
  return '/academic/years?' + new URLSearchParams({ transitionYear: String(year.id), transition: String(item.transition_id), pendingSetup: String(item.id), organization: String(org), actor: String(actor) });
}
export function rolloverRegistrationUrl(item: PendingSubjectSetupItem, year: AcademicYear, org?: number, actor?: number) {
  return '/academic/subjects/catalogue?' + new URLSearchParams({ curriculum: String(year.curriculum), year: String(year.id), transition: String(item.transition_id), pendingSetup: String(item.id), profile: String(item.canonical_subject_id), level: item.canonical_snapshot.level ?? '', organization: String(org), actor: String(actor), returnTo: rolloverReturnUrl(item, year, org, actor) });
}
export function rolloverContextMatches(params: Pick<URLSearchParams, 'get'>, org?: number, actor?: number) {
  return !!org && !!actor && params.get('organization') === String(org) && params.get('actor') === String(actor);
}
export function pendingCatalogMatch(item: PendingSubjectSetupItem, row: SubjectCatalogItem) {
  return row.source === item.canonical_source && Number(row.catalog_subject_id) === item.canonical_subject_id && row.level === item.canonical_snapshot.level;
}
export function transitionReturnTarget(raw: string | null) {
  const safe = parseAppDestination(raw);
  return safe && new URL(safe, 'http://localhost').pathname === '/academic/years' ? safe : '/academic/years';
}
