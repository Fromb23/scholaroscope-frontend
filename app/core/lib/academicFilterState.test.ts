import { describe, expect, it } from 'vitest';
import { readAcademicFilters, updateAcademicFilters } from './academicFilterState';
import { academicOptionScope, teachingContextLabel } from './academicScope';

describe('shared operational selection', () => {
  const defaults = { curriculum: null, academic_year: null, term: null, cohort: null, cohort_subject: null, page: 1 };
  it('uses current scope for unselected teaching, without an older-year fallback', () => {
    expect(academicOptionScope(new URLSearchParams(), 'teaching')).toEqual({ scope: 'current' });
  });
  it('preserves explicit historical reporting and future planning identities', () => {
    expect(academicOptionScope(new URLSearchParams('academic_year=14&term=9'), 'browse')).toEqual({ scope: 'all', academic_year: 14, term: 9 });
    expect(academicOptionScope(new URLSearchParams('academicYear=18'), 'setup')).toEqual({ scope: 'all', academic_year: 18 });
    expect(academicOptionScope(new URLSearchParams('scope=historical'), 'browse')).toEqual({ scope: 'historical' });
  });
  it('clears descendants after year changes and preserves deliberate same-parent history', () => {
    const previous = { curriculum: 4, academic_year: 14, term: 9, cohort: 7, cohort_subject: 11, page: 1 };
    expect(updateAcademicFilters(previous, { academic_year: 18 }, defaults)).toEqual({ curriculum: 4, academic_year: 18, term: null, cohort: null, cohort_subject: null, page: 1 });
    expect(updateAcademicFilters(previous, { page: 2 }, defaults)).toEqual({ ...previous, page: 2 });
  });
  it('rejects malformed numeric URL identities while retaining valid explicit selection', () => {
    expect(readAcademicFilters(defaults, new URLSearchParams('academic_year=NaN&cohort=-1&term=9&page=Infinity'), ['academic_year', 'cohort', 'term', 'page'])).toEqual({ ...defaults, term: 9 });
  });
  it('distinguishes identical subject names by operational grade, year and class', () => {
    expect(teachingContextLabel({ subject_name: 'Computer Studies', level: 'Grade 11', academic_year_name: '2027', cohort_name: 'Green STEM B' })).toBe('Computer Studies · Grade 11 · 2027 · Green STEM B');
  });
});
