import { describe, expect, it } from 'vitest';
import type { SchemeOfWork } from '@/app/core/types/schemes';
import { selectSchemeApplication, schemeApplicationHref } from './applicationContext';

const plan = {
  id: 4, is_historical: false,
  applications: [
    { id: 1, cohort_subject: 10, status: 'DETACHED', is_origin: true },
    { id: 2, cohort_subject: 20, status: 'ACTIVE' },
  ],
} as SchemeOfWork;

describe('scheme class navigation context', () => {
  it('keeps suspended current-period classes out of operational selection', () => {
    const suspended = { ...plan, applications: [{ ...plan.applications[1], status: 'SUSPENDED' as const }] };
    expect(selectSchemeApplication(suspended, '2', false)).toBeUndefined();
    expect(selectSchemeApplication(suspended, '2', true)?.id).toBe(2);
    expect(suspended.is_historical).toBe(false);
    expect(schemeApplicationHref(suspended)).toBe('/schemes/4');
  });
  it('selects the sole active application without resurrecting the origin', () => {
    expect(selectSchemeApplication(plan, null, false)?.id).toBe(2);
    expect(schemeApplicationHref(plan)).toContain('application_id=2');
    expect(selectSchemeApplication(plan, '1', false)).toBeUndefined();
  });
  it('requires selection for multiple classes and carries an explicitly selected class', () => {
    const shared = { ...plan, applications: [...plan.applications, { ...plan.applications[1], id: 3, cohort_subject: 30 }] };
    expect(selectSchemeApplication(shared, null, false)).toBeUndefined();
    expect(selectSchemeApplication(shared, null, false, '30')?.id).toBe(3);
    expect(schemeApplicationHref(shared, '30')).toContain('application_id=3');
  });
  it('requires explicit historical identity and keeps retained content inspectable', () => {
    expect(selectSchemeApplication(plan, null, true)).toBeUndefined();
    expect(selectSchemeApplication(plan, '1', true)?.id).toBe(1);
    const retained = { ...plan, applications: [plan.applications[0]] };
    expect(selectSchemeApplication(retained, null, false)).toBeUndefined();
    expect(schemeApplicationHref(retained)).toBe('/schemes/4');
    expect(selectSchemeApplication(plan, '99', true)).toBeUndefined();
  });
  it('requires explicit history when reviewing a completed term', () => {
    const historical = { ...plan, is_historical: true };
    expect(selectSchemeApplication(historical, null, false)).toBeUndefined();
    expect(selectSchemeApplication(historical, '2', true)?.id).toBe(2);
  });
});
