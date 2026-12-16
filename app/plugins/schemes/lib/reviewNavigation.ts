import { parseAppDestination } from '@/app/core/auth/navigation';
export function buildSchemeReviewHref(scheme: number, application: number, returnTo: string) {
  const params = new URLSearchParams({
    application: String(application),
    view: 'term-review',
    scope: 'all',
  });
  const safe = parseAppDestination(returnTo);
  if (safe) params.set('returnTo', safe);
  return `/schemes/${scheme}?${params}`;
}
