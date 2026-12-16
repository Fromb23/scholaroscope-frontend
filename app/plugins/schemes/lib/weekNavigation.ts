import type { SchemeWeek, SchemeOfWork } from '@/app/core/types/schemes';

export function selectedSchemeWeek(weeks: Pick<SchemeWeek, 'id'>[], parameter: string | null, calendar: SchemeOfWork['calendar_weeks']): number | null {
  if (parameter !== null) {
    const id = /^\d+$/.test(parameter) ? Number(parameter) : NaN;
    return Number.isSafeInteger(id) && weeks.some(week => week.id === id) ? id : null;
  }
  const current = calendar?.find(week => week.is_current)?.id;
  return current && weeks.some(week => week.id === current) ? current : null;
}
