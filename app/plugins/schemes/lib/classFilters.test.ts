import { describe, expect, it } from 'vitest';
import { matchesSchemeClass } from './classFilters';
import type { SchemeOfWork } from '@/app/core/types/schemes';
describe('shared class filters', () => {
  it('finds the shared scheme through its secondary class without duplicating it', () => {
    const scheme = {
      cohort: 1,
      applications: [
        { cohort: 1, cohort_subject: 11, status: 'ACTIVE' },
        { cohort: 2, cohort_subject: 22, status: 'ACTIVE' },
        { cohort: 3, cohort_subject: 33, status: 'DETACHED' },
      ],
    } as SchemeOfWork;
    expect([scheme].filter((s) => matchesSchemeClass(s, '2', '22'))).toEqual([scheme]);
    expect(matchesSchemeClass(scheme, '3', '')).toBe(false);
    expect(matchesSchemeClass(scheme, '', '33')).toBe(false);
  });
});
