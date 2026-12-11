import { describe, expect, it } from 'vitest';
import { selectedSchemeWeek } from './weekNavigation';
const weeks = [{ id: 10 }, { id: 20 }, { id: 30 }];
const calendar = [{ id: 20, is_current: true, start_date: '2026-01-08', end_date: '2026-01-14', can_prepare: true, explanation: 'Teaching' }];
describe('scheme week URL restoration', () => {
  it('honours direct links and back/forward parameters over current week', () => {
    expect(['10', '30', '10'].map(value => selectedSchemeWeek(weeks, value, calendar))).toEqual([10, 30, 10]);
    expect(selectedSchemeWeek(weeks, null, calendar)).toBe(20);
  });
  it('requires selection for invalid, foreign, or unavailable calendar weeks', () => {
    for (const value of ['999', '-1', '1e1', '']) expect(selectedSchemeWeek(weeks, value, calendar)).toBeNull();
    expect(selectedSchemeWeek([{ id: 40 }], '20', calendar)).toBeNull();
    expect(selectedSchemeWeek(weeks, null, [])).toBeNull();
  });
});
