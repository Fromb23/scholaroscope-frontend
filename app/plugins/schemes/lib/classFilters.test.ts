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

it.each(['archived', 'unused', 'all'] as const)('matches retained associations in %s without duplication', (usage) => {
  const scheme = { cohort: 99, applications: [
    { cohort: 1, cohort_subject: 11, status: 'SUSPENDED', is_origin: true },
    { cohort: 2, cohort_subject: 22, status: 'SUSPENDED' },
    { cohort: 3, cohort_subject: 33, status: 'DETACHED' },
    { cohort: 4, cohort_subject: 44, status: 'HISTORICAL' },
    { cohort: 5, cohort_subject: 55, status: 'ACTIVE' },
  ] } as SchemeOfWork;
  for (const id of [1, 2, 3, 4, 5]) {
    expect([scheme].filter(s => matchesSchemeClass(s, String(id), String(id * 11), usage))).toEqual([scheme]);
  }
  expect(matchesSchemeClass(scheme, '99', '', usage)).toBe(false);
  expect(matchesSchemeClass(scheme, '1', '22', usage)).toBe(false);
  for (const id of [1, 2, 3, 4, 99]) expect(matchesSchemeClass(scheme, String(id), '', 'active')).toBe(false);
  scheme.applications[0].status = 'ACTIVE';
  expect(matchesSchemeClass(scheme, '1', '11', 'active')).toBe(true);
});
