import { describe, it, expect } from 'vitest';
import { resolveSchemeTerm, requiredSchemeLessons, resolveSchemeContext, schemeContextLabel } from './adaptive';
import type { SchemeContentSequenceEntry } from '@/app/core/types/schemes';
const current = { cohortSubjectId: 11, subjectName: 'Computer Studies', levelLabel: 'grade11', academicYearName: '2027', cohortName: 'Green STEM B' };
const earlier = { ...current, cohortSubjectId: 10, levelLabel: 'grade10', academicYearName: '2026' };
describe('adaptive scheme context and capacity', () => {
  it('preselects one choice or an authorized class link and preserves real ambiguity', () => {
    expect(resolveSchemeContext([current], null)).toBe(current);
    expect(resolveSchemeContext([current, earlier], null)).toBeNull();
    expect(resolveSchemeContext([current, earlier], '11')).toBe(current);
    expect(resolveSchemeContext([current], '999')).toBeNull();
  });
  it('distinguishes identical subject names by source context', () => {
    expect(schemeContextLabel(current)).toBe('Computer Studies · Grade 11 · 2027 · Green STEM B');
    expect(schemeContextLabel(earlier)).not.toBe(schemeContextLabel(current));
  });
  it('counts lesson allocation and leaves deferred content out of capacity', () => {
    const entries: SchemeContentSequenceEntry[] = [
      { entry_id: 'early', sub_strand_id: 10, estimated_lessons: 4, coverage_state: 'COVERAGE_UNKNOWN', deferred: false },
      { entry_id: 'current', sub_strand_id: 11, estimated_lessons: 3, coverage_state: 'COVERAGE_UNKNOWN', deferred: false },
    ];
    expect(requiredSchemeLessons(entries)).toBe(7);
    expect(requiredSchemeLessons([{ ...entries[0], deferred: true }, entries[1]])).toBe(3);
    expect(requiredSchemeLessons([...entries].reverse())).toBe(7);
    expect(entries[0].coverage_state).toBe('COVERAGE_UNKNOWN');
  });
});

it('requires explicit ambiguous future terms and rejects incompatible route terms', () => {
  const terms = [{ id: 1 }, { id: 2 }];
  expect(resolveSchemeTerm(terms, null, null)).toBeNull();
  expect(resolveSchemeTerm(terms, '2', 1)).toBe(terms[1]);
  expect(resolveSchemeTerm(terms, '99', 1)).toBeNull();
  expect(resolveSchemeTerm([terms[0]], null, null)).toBe(terms[0]);
});
