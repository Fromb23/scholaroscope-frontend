export type OperationalScope = 'current' | 'historical' | 'upcoming' | 'all';

export interface OperationalScopeParams {
  scope?: OperationalScope;
  term?: number | string;
  term_id?: number | string;
  academic_year?: number | string;
  academic_year_id?: number | string;
}

export type AcademicSelectionIntent = 'teaching' | 'browse' | 'setup';

export function teachingContextLabel(context: {
  display_label?: string; subject_name: string; cohort_name?: string;
  cohort_level?: string | null; level?: string | null; academic_year_name?: string | null;
}) {
  return context.display_label ?? [context.subject_name, context.cohort_level ?? context.level,
    context.academic_year_name, context.cohort_name].filter(Boolean).join(' · ');
}

export function academicOptionScope(
  params: Pick<URLSearchParams, 'get'>,
  intent: AcademicSelectionIntent,
): { scope: OperationalScope; academic_year?: number; term?: number; curriculum?: number } {
  const id = (...keys: string[]) => {
    for (const key of keys) {
      const value = Number(params.get(key));
      if (Number.isSafeInteger(value) && value > 0) return value;
    }
    return undefined;
  };
  const academic_year = id('academic_year', 'academic_year_id', 'academicYear', 'year');
  const term = id('term', 'term_id');
  const curriculum = id('curriculum', 'curriculum_id');
  const requestedScope = params.get('scope');
  const scope = ['current', 'historical', 'upcoming', 'all'].includes(requestedScope ?? '')
    ? requestedScope as OperationalScope
    : academic_year || term || intent === 'setup' ? 'all' : 'current';
  return { scope, ...(academic_year ? { academic_year } : {}), ...(term ? { term } : {}), ...(curriculum ? { curriculum } : {}) };
}

function cleanParams(params?: object): Record<string, string | number | boolean> {
  return Object.fromEntries(
    Object.entries(params ?? {}).filter(([, value]) => value !== undefined && value !== null && value !== '')
  ) as Record<string, string | number | boolean>;
}

export function withOperationalScope<T extends object>(
  params?: T,
  termAliases: string[] = [],
): T & OperationalScopeParams {
  const cleaned = cleanParams(params);
  const explicitTerm = cleaned.term
    ?? cleaned.term_id
    ?? termAliases.map((alias) => cleaned[alias]).find((value) => value !== undefined);

  if (explicitTerm !== undefined) {
    return {
      ...cleaned,
      term: explicitTerm,
    } as T & OperationalScopeParams;
  }

  if (typeof cleaned.scope === 'string') {
    return cleaned as T & OperationalScopeParams;
  }

  const explicitYear = cleaned.academic_year ?? cleaned.academic_year_id;
  if (explicitYear !== undefined) {
    return { ...cleaned, academic_year: explicitYear } as T & OperationalScopeParams;
  }

  return {
    ...cleaned,
    scope: 'current',
  } as T & OperationalScopeParams;
}
