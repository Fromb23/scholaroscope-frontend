import { expect, it } from 'vitest';
import { buildSchemeReviewHref } from './reviewNavigation';
it('preserves the exact scheme, application, historical scope and return filters', () => {
  const url = new URL(buildSchemeReviewHref(4, 9, '/dashboard?term=20'), 'https://example.test');
  expect(url.pathname).toBe('/schemes/4');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    application: '9',
    view: 'term-review',
    scope: 'all',
    returnTo: '/dashboard?term=20',
  });
});
it('rejects external return destinations', () => {
  expect(buildSchemeReviewHref(4, 9, 'https://evil.test')).not.toContain('returnTo');
});
