import type { SchemeContentSequenceEntry } from '@/app/core/types/schemes';

export interface SchemeTeachingChoice {
  cohortSubjectId: number; subjectName: string; levelLabel: string;
  academicYearName: string | null; cohortName: string;
}
export function schemeContextLabel(option: SchemeTeachingChoice): string {
  return `${option.subjectName} · ${option.levelLabel.replace(/^grade\s*/i, 'Grade ')} · ${option.academicYearName ?? 'Year not available'} · ${option.cohortName}`;
}
export function resolveSchemeContext<T extends SchemeTeachingChoice>(options: T[], requested: string | null): T | null {
  if (requested) return options.find((option) => String(option.cohortSubjectId) === requested) ?? null;
  return options.length === 1 ? options[0] : null;
}
export function requiredSchemeLessons(entries: SchemeContentSequenceEntry[]): number {
  return entries.reduce((total, entry) => total + (entry.deferred ? 0 : entry.estimated_lessons ?? 1), 0);
}

export function resolveSchemeTerm<T extends { id: number }>(terms: T[], requested: string | null, current: number | null): T | null {
  if (requested === '') return null;
  if (requested) return terms.find((term) => String(term.id) === requested) ?? null;
  if (current) return terms.find((term) => term.id === current) ?? null;
  return terms.length === 1 ? terms[0] : null;
}
