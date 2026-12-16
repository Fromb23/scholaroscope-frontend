import { describe, expect, it } from 'vitest';
import { pendingCatalogMatch, rolloverContextMatches, rolloverRegistrationUrl, transitionReturnTarget } from './rolloverNavigation';
import type { AcademicYear, PendingSubjectSetupItem, SubjectCatalogItem } from '@/app/core/types/academic';
const item = { id: 91, transition_id: 5, canonical_source: 'cbc', canonical_subject_id: 10, canonical_snapshot: { level: 'grade11' } } as PendingSubjectSetupItem;
describe('rollover navigation', () => {
 it('carries exact identity and a safe transition return target', () => {
  const url = new URL(rolloverRegistrationUrl(item, { id: 2, curriculum: 7 } as AcademicYear, 3, 4), 'http://localhost');
  expect(url.searchParams.get('profile')).toBe('10');
  const target = transitionReturnTarget(url.searchParams.get('returnTo'));
  expect(target).toContain('transitionYear=2'); expect(target).toContain('pendingSetup=91'); expect(target).toContain('transition=5');
  expect(rolloverContextMatches(url.searchParams, 3, 4)).toBe(true);
  expect(rolloverContextMatches(url.searchParams, 6, 4)).toBe(false);
  expect(rolloverContextMatches(url.searchParams, 3, 8)).toBe(false);
 });
 it('rejects external targets and matches canonical identity rather than titles', () => {
  expect(transitionReturnTarget('https://evil.example')).toBe('/academic/years');
  expect(transitionReturnTarget('//evil.example')).toBe('/academic/years');
  expect(pendingCatalogMatch(item, { source: 'cbc', catalog_subject_id: '10', level: 'grade11' } as SubjectCatalogItem)).toBe(true);
  expect(pendingCatalogMatch(item, { source: 'cbc', catalog_subject_id: '11', level: 'grade11' } as SubjectCatalogItem)).toBe(false);
 });
});
