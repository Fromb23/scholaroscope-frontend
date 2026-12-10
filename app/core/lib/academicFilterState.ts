type FilterValue = string | number | null;
export type AcademicFilterState = Record<string, FilterValue>;

const hierarchy = [
  ['curriculum', 'curriculum_id'],
  ['academic_year', 'academic_year_id', 'academicYear', 'year'],
  ['term', 'term_id'],
  ['cohort', 'cohort_id'],
  ['subject', 'subject_id', 'cohort_subject', 'cohort_subject_id'],
];

export function updateAcademicFilters<T extends AcademicFilterState>(previous: T, updates: Partial<T>, defaults: AcademicFilterState): T {
  const next = { ...previous, ...updates };
  for (let index = 0; index < hierarchy.length; index += 1) {
    if (!hierarchy[index].some(key => key in updates && updates[key] !== previous[key])) continue;
    for (const key of hierarchy.slice(index + 1).flat()) {
      if (key in next && !(key in updates)) (next as AcademicFilterState)[key] = defaults[key] ?? null;
    }
  }
  return next;
}

export function readAcademicFilters<T extends AcademicFilterState>(defaults: T, params: Pick<URLSearchParams, 'get'>, numericKeys: string[]): T {
  const next = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const raw = params.get(key);
    if (raw === null) continue;
    if (typeof defaults[key] === 'number' || numericKeys.includes(key)) {
      const value = Number(raw);
      if (Number.isSafeInteger(value) && value > 0) (next as AcademicFilterState)[key] = value;
    } else {
      (next as AcademicFilterState)[key] = raw;
    }
  }
  return next;
}
