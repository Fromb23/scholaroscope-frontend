'use client';

import { teachingContextLabel } from '@/app/core/lib/academicScope';
import { useAcademicOptionScope } from '@/app/core/hooks/useAcademicOptionScope';
import { resolveErrorMessage } from '@/app/core/errors';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { parseAppDestination } from '@/app/core/auth/navigation';
import { BookOpen, Plus } from 'lucide-react';
import { Badge } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';
import { Card } from '@/app/components/ui/Card';
import { ErrorBanner } from '@/app/components/ui/ErrorBanner';
import { ErrorState } from '@/app/components/ui/ErrorState';
import { Input } from '@/app/components/ui/Input';
import { LoadingSpinner } from '@/app/components/ui/LoadingSpinner';
import { Select } from '@/app/components/ui/Select';
import { useCurricula, useSubjects, useTerms } from '@/app/core/hooks/useAcademic';
import { useCohorts } from '@/app/core/hooks/useCohorts';
import { useInstructorCohortAccess } from '@/app/core/hooks/useInstructorCohortAccess';
import { useInstructors } from '@/app/core/hooks/useInstructors';
import { useSchemes } from '@/app/core/hooks/useSchemes';
import {
  canCreateWorkForTerm,
  formatWorkTermOptionLabel,
  resolveExplicitWorkTermId,
  resolveWorkSelectedTermId,
} from '@/app/core/components/academic/terms/termSelection';
import { SchemeComplianceOverview } from '@/app/plugins/schemes/components/SchemeComplianceOverview';
import type { AdminGroupingMode, AdminWorkViewMode } from '@/app/core/types/adminWorkViews';
import type { SchemeOfWork } from '@/app/core/types/schemes';
import { useAuth } from '@/app/context/AuthContext';
import { isSelfManagedTeachingAdmin } from '@/app/core/lib/workspaces';
import { getReturnBackLabel } from '@/app/core/lib/workspaceReturn';
import { matchesSchemeClass } from '../lib/classFilters';
import { SchemeCard } from './SchemeCard';
import { selectSchemeApplication } from '@/app/plugins/schemes/lib/applicationContext';
import { useSemanticPageTitle } from '@/app/core/pageIdentity/PageTitleProvider';
import { getSchemesPageTitle } from '@/app/plugins/schemes/lib/pageTitle';

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function matchesSearch(scheme: SchemeOfWork, search: string): boolean {
  const normalizedSearch = normalizeText(search);
  if (!normalizedSearch) {
    return true;
  }

  return [
    scheme.title,
    scheme.subject_name,
    scheme.level_label,
    scheme.teacher_name,
    scheme.term_name,
    scheme.cohort_name,
    scheme.curriculum_name,
  ].some((value) => normalizeText(value).includes(normalizedSearch));
}

function teacherLabel(scheme: SchemeOfWork): string {
  return scheme.teacher_name?.trim() || 'Unassigned instructor';
}

function toOptionalNumber(value: string): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(parsed) ? parsed : undefined;
}

interface SectionHeadingProps {
  title: string;
  description?: string;
}

function SectionHeading({ title, description }: SectionHeadingProps) {
  return (
    <div>
      <h2 className="text-lg font-semibold theme-text">{title}</h2>
      {description ? <p className="mt-1 text-sm theme-subtle">{description}</p> : null}
    </div>
  );
}

interface SchemeGroupSection {
  key: string;
  label: string;
  description: string;
  items: SchemeOfWork[];
}

interface SchemeGroup {
  key: string;
  label: string;
  description: string;
  itemCount: number;
  sections: SchemeGroupSection[];
}

function buildAdminSchemeGroups(
  schemes: SchemeOfWork[],
  groupingMode: AdminGroupingMode,
): SchemeGroup[] {
  const groups = new Map<string, {
    label: string;
    description: string;
    itemCount: number;
    sections: Map<string, SchemeGroupSection>;
  }>();

  schemes.forEach((scheme) => {
    const cohortLabel = scheme.cohort_name?.trim() || 'Unassigned class';
    const subjectLabel = scheme.subject_name?.trim() || 'Unassigned subject';
    const instructorLabel = teacherLabel(scheme);

    let groupKey = `cohort:${scheme.cohort ?? cohortLabel}`;
    let groupLabel = cohortLabel;
    let groupDescription = "Class view starts from learners' classroom context.";
    let sectionKey = `cohort-subject:${scheme.cohort_subject ?? scheme.subject ?? subjectLabel}`;
    let sectionLabel = subjectLabel;
    let sectionDescription = `Teacher: ${instructorLabel}`;

    if (groupingMode === 'instructor') {
      groupKey = `teacher:${scheme.teacher ?? instructorLabel}`;
      groupLabel = instructorLabel;
      groupDescription = 'Instructor view starts from teacher workload.';
      sectionKey = `class-subject:${scheme.cohort ?? cohortLabel}:${scheme.subject ?? subjectLabel}`;
      sectionLabel = `${cohortLabel} · ${subjectLabel}`;
      sectionDescription = 'Class and subject context for this instructor.';
    } else if (groupingMode === 'subject') {
      groupKey = `subject:${scheme.subject ?? subjectLabel}`;
      groupLabel = subjectLabel;
      groupDescription = 'Subject view highlights where the scheme workload sits across classes.';
      sectionKey = `class-teacher:${scheme.cohort ?? cohortLabel}:${scheme.teacher ?? instructorLabel}`;
      sectionLabel = `${cohortLabel} · ${instructorLabel}`;
      sectionDescription = 'Class and instructor context for this subject.';
    }

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        label: groupLabel,
        description: groupDescription,
        itemCount: 0,
        sections: new Map<string, SchemeGroupSection>(),
      });
    }

    const group = groups.get(groupKey);
    if (!group) {
      return;
    }

    group.itemCount += 1;

    if (!group.sections.has(sectionKey)) {
      group.sections.set(sectionKey, {
        key: sectionKey,
        label: sectionLabel,
        description: sectionDescription,
        items: [],
      });
    }

    group.sections.get(sectionKey)?.items.push(scheme);
  });

  return Array.from(groups.entries())
    .map(([key, group]) => ({
      key,
      label: group.label,
      description: group.description,
      itemCount: group.itemCount,
      sections: Array.from(group.sections.values())
        .map((section) => ({
          ...section,
          items: [...section.items].sort((left, right) => left.title.localeCompare(right.title)),
        }))
        .sort((left, right) => left.label.localeCompare(right.label)),
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
}

export function SchemesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeOrg, activeOperatingContext, capabilities, user } = useAuth();
  const teachingSurface = activeOperatingContext === 'MY_TEACHING' && Boolean(capabilities.can_teach);
  const managementSurface = activeOperatingContext === 'WORKSPACE_MANAGEMENT';
  const canUseTeacherModeAsAdmin = isSelfManagedTeachingAdmin({
    activeOrg,
    capabilities,
    user,
  });
  const isInstitutionalAdminSupervisor = managementSurface && !teachingSurface && !canUseTeacherModeAsAdmin;
  const instructorAccess = useInstructorCohortAccess();
  const [viewMode, setViewMode] = useState<AdminWorkViewMode>('admin_supervision');
  const [groupingMode, setGroupingMode] = useState<AdminGroupingMode>('class');
  const [search, setSearch] = useState('');
  const [usageFilter, setUsageFilter] = useState<'active' | 'unused' | 'archived' | 'all'>(() => { const usage = searchParams.get('usage'); return usage === 'unused' || usage === 'archived' || usage === 'all' ? usage : 'active'; });
  const [termFilter, setTermFilter] = useState(searchParams.get('term') ?? '');
  const [cohortSubjectFilter, setCohortSubjectFilter] = useState(() => { const id = toOptionalNumber(searchParams.get('cohort_subject') ?? ''); return id ? String(id) : ''; });
  const [subjectFilter, setSubjectFilter] = useState(() => { const id = toOptionalNumber(searchParams.get('subject') ?? ''); return id ? String(id) : ''; });
  const [cohortFilter, setCohortFilter] = useState(() => { const id = toOptionalNumber(searchParams.get('cohort') ?? ''); return id ? String(id) : ''; });
  const [instructorFilter, setInstructorFilter] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const { curricula } = useCurricula();
  const { terms, loading: termsLoading } = useTerms();
  const { subjects } = useSubjects();
  const { cohorts } = useCohorts(useAcademicOptionScope('browse'));
  const { instructors } = useInstructors({ enabled: isInstitutionalAdminSupervisor });
  const selectedInstructorId = useMemo(() => {
    if (!instructorFilter.startsWith('id:')) {
      return undefined;
    }

    const parsed = Number(instructorFilter.slice(3));
    return Number.isFinite(parsed) ? parsed : undefined;
  }, [instructorFilter]);
  const safeReturnTo = useMemo(() => {
    const value = searchParams.get('returnTo');
    return parseAppDestination(value);
  }, [searchParams]);
  const effectiveMyTeachingMode = teachingSurface || canUseTeacherModeAsAdmin || viewMode === 'my_teaching';
  const institutionComplianceMode = isInstitutionalAdminSupervisor && !effectiveMyTeachingMode;
  const pageTitle = getSchemesPageTitle(effectiveMyTeachingMode, isInstitutionalAdminSupervisor);
  useSemanticPageTitle(pageTitle);
  const queryTerm = useMemo(() => toOptionalNumber(searchParams.get('term') ?? ''), [searchParams]);
  const explicitTermId = useMemo(
    () => resolveExplicitWorkTermId(toOptionalNumber(termFilter) ?? null, terms),
    [termFilter, terms],
  );
  const allTerms = searchParams.get('scope') === 'all';
  const selectedTermId = useMemo(() => resolveWorkSelectedTermId({
    requestedTermId: queryTerm,
    terms,
  }), [queryTerm, terms]);
  const selectedTermRecord = useMemo(
    () => terms.find((term) => term.id === selectedTermId) ?? null,
    [selectedTermId, terms],
  );
  const selectedTermAcceptsNewWork = canCreateWorkForTerm(selectedTermRecord);
  const assignedCohortSubjectOptions = useMemo(() => (
    Array.from(
      new Map(
        instructorAccess.assignments
          .filter((assignment) => (
            typeof assignment.cohort_subject_id === 'number'
            && assignment.subject_offering_status !== 'DROPPED_HISTORICAL'
          ))
          .map((assignment) => [
            assignment.cohort_subject_id,
            {
              id: assignment.cohort_subject_id as number,
              cohortId: assignment.cohort_id,
              cohortName: assignment.cohort_name,
              label: teachingContextLabel(assignment),
            },
          ])
      ).values()
    ).sort((left, right) => left.label.localeCompare(right.label))
  ), [instructorAccess.assignments]);
  const visibleAssignedCohortSubjectOptions = useMemo(
    () => assignedCohortSubjectOptions.filter((option) => (
      !cohortFilter || String(option.cohortId) === cohortFilter
    )),
    [assignedCohortSubjectOptions, cohortFilter]
  );
  const availableCohorts = useMemo(() => {
    if (!effectiveMyTeachingMode) {
      return cohorts;
    }

    return Array.from(
      new Map(
        assignedCohortSubjectOptions.map((option) => [
          option.cohortId,
          {
            id: option.cohortId,
            name: option.cohortName,
          },
        ])
      ).values()
    ).sort((left, right) => left.name.localeCompare(right.name));
  }, [assignedCohortSubjectOptions, cohorts, effectiveMyTeachingMode]);
  const schemeFilters = useMemo(() => ({
    usage: usageFilter,
    term: allTerms ? undefined : selectedTermId ?? undefined,
    scope: allTerms ? 'all' as const : undefined,
    cohort_subject: toOptionalNumber(cohortSubjectFilter),
    subject: cohortSubjectFilter ? undefined : toOptionalNumber(subjectFilter),
    teacher: effectiveMyTeachingMode
      ? user?.id
      : selectedInstructorId,
  }), [allTerms, cohortSubjectFilter, effectiveMyTeachingMode, selectedInstructorId, selectedTermId, subjectFilter, user?.id, usageFilter]);
  const { schemes, loading, error, downloadSchemeDocx } = useSchemes(
    schemeFilters,
    { enabled: !institutionComplianceMode && !termsLoading && (allTerms || selectedTermId !== null) },
  );
  const showCreateDraft = (teachingSurface || canUseTeacherModeAsAdmin) && selectedTermAcceptsNewWork;
  const createButtonLabel = effectiveMyTeachingMode
    ? 'Create my draft scheme'
    : 'Create draft scheme';
  const subtitle = teachingSurface
    ? 'Create draft schemes, review term coverage, and keep your teaching sequence organized.'
    : viewMode === 'my_teaching'
      ? 'Use My Teaching to view only schemes tied to your own teaching work.'
      : 'Admin supervision shows organization work by class, instructor, and subject.';

  useEffect(() => {
    const usage = searchParams.get('usage');
    setUsageFilter(usage === 'unused' || usage === 'archived' || usage === 'all' ? usage : 'active');
    setTermFilter(searchParams.get('term') ?? '');
    const positiveId = (key: string) => { const raw = searchParams.get(key) ?? ''; return /^[1-9]\d*$/.test(raw) ? raw : ''; };
    setCohortSubjectFilter(positiveId('cohort_subject'));
    setSubjectFilter(positiveId('subject'));
    setCohortFilter(positiveId('cohort'));
  }, [searchParams]);

  const updateDiscoveryFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value); else params.delete(key);
    router.replace(`/schemes?${params}`, { scroll: false });
  };

  useEffect(() => {
    if (termsLoading || terms.length === 0) {
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    const rawQueryTerm = params.get('term');
    const currentQueryTerm = toOptionalNumber(rawQueryTerm ?? '');
    if (!rawQueryTerm || resolveExplicitWorkTermId(currentQueryTerm ?? null, terms) !== null) {
      return;
    }
    params.delete('term');

    const nextQuery = params.toString();
    router.replace(nextQuery ? `/schemes?${nextQuery}` : '/schemes', { scroll: false });
  }, [router, searchParams, terms, terms.length, termsLoading]);

  const handleTermFilterChange = (value: string) => {
    setTermFilter(value);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('scope');
    if (value === 'all') {
      params.delete('term');
      params.set('scope', 'all');
    } else if (value) {
      params.set('term', value);
    } else {
      params.delete('term');
    }
    const nextQuery = params.toString();
    router.replace(nextQuery ? `/schemes?${nextQuery}` : '/schemes', { scroll: false });
  };

  useEffect(() => {
    if (canUseTeacherModeAsAdmin && viewMode !== 'my_teaching') {
      setViewMode('my_teaching');
    }
  }, [canUseTeacherModeAsAdmin, viewMode]);

  const instructorOptions = useMemo(() => {
    const options = new Map<string, { value: string; label: string }>();

    instructors.forEach((instructor) => {
      options.set(`id:${instructor.id}`, {
        value: `id:${instructor.id}`,
        label: instructor.full_name || instructor.email,
      });
    });

    schemes.forEach((scheme) => {
      if (typeof scheme.teacher === 'number') {
        const key = `id:${scheme.teacher}`;
        if (!options.has(key)) {
          options.set(key, {
            value: key,
            label: teacherLabel(scheme),
          });
        }
        return;
      }

      const schemeTeacher = normalizeText(scheme.teacher_name);
      if (!schemeTeacher) {
        return;
      }

      const key = `name:${schemeTeacher}`;
      if (!options.has(key)) {
        options.set(key, {
          value: key,
          label: teacherLabel(scheme),
        });
      }
    });

    return Array.from(options.values()).sort((left, right) => left.label.localeCompare(right.label));
  }, [instructors, schemes]);

  const filteredSchemes = useMemo(
    () => schemes.filter((scheme) => {
      if (!matchesSearch(scheme, search)) {
        return false;
      }

      if (!matchesSchemeClass(scheme, cohortFilter, cohortSubjectFilter, usageFilter)) return false;

      if (isInstitutionalAdminSupervisor && viewMode === 'admin_supervision' && instructorFilter) {
        if (instructorFilter.startsWith('id:')) {
          return String(scheme.teacher ?? '') === instructorFilter.slice(3);
        }

        if (instructorFilter.startsWith('name:')) {
          return normalizeText(scheme.teacher_name) === instructorFilter.slice(5);
        }
      }

      return true;
    }),
    [cohortFilter, cohortSubjectFilter, instructorFilter, isInstitutionalAdminSupervisor, schemes, search, usageFilter, viewMode],
  );
  const workspaceHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set('usage', usageFilter);
    if (allTerms) params.set('scope', 'all');
    else if (explicitTermId) params.set('term', String(explicitTermId));
    if (cohortSubjectFilter) params.set('cohort_subject', cohortSubjectFilter);
    if (!cohortSubjectFilter && subjectFilter) params.set('subject', subjectFilter);
    if (cohortFilter) params.set('cohort', cohortFilter);
    if (safeReturnTo) params.set('returnTo', safeReturnTo);
    const query = params.toString();
    return query ? `/schemes?${query}` : '/schemes';
  }, [allTerms, cohortFilter, cohortSubjectFilter, explicitTermId, safeReturnTo, subjectFilter, usageFilter]);
  const createSchemeHref = useMemo(() => {
    const params = new URLSearchParams();
    if (cohortSubjectFilter) params.set('cohort_subject', cohortSubjectFilter);
    if (explicitTermId) params.set('term', String(explicitTermId));
    params.set('returnTo', workspaceHref);
    return `/schemes/new?${params.toString()}`;
  }, [cohortSubjectFilter, explicitTermId, workspaceHref]);
  const backLabel = getReturnBackLabel(safeReturnTo);

  const multipleActiveCurricula = useMemo(() => {
    const activeCount = curricula.filter((curriculum) => curriculum.is_active).length;
    if (activeCount > 1) {
      return true;
    }

    return new Set(filteredSchemes.map((scheme) => normalizeText(scheme.curriculum_name))).size > 1;
  }, [curricula, filteredSchemes]);

  const groupedSchemes = useMemo(() => {
    const groups = new Map<string, Map<string, SchemeOfWork[]>>();

    filteredSchemes.forEach((scheme) => {
      const outerKey = multipleActiveCurricula
        ? scheme.curriculum_name || 'Unlabelled curriculum'
        : scheme.subject_name || 'Unlabelled subject';
      const innerKey = multipleActiveCurricula
        ? `${scheme.subject_name || 'Unlabelled subject'}:::${scheme.level_label || 'Unlabelled level'}`
        : scheme.level_label || 'Unlabelled level';

      if (!groups.has(outerKey)) {
        groups.set(outerKey, new Map<string, SchemeOfWork[]>());
      }

      const innerGroup = groups.get(outerKey);
      if (!innerGroup) {
        return;
      }

      const current = innerGroup.get(innerKey) ?? [];
      current.push(scheme);
      innerGroup.set(innerKey, current);
    });

    return Array.from(groups.entries());
  }, [filteredSchemes, multipleActiveCurricula]);

  const adminGroupedSchemes = useMemo(
    () => (isInstitutionalAdminSupervisor && viewMode === 'admin_supervision'
      ? buildAdminSchemeGroups(filteredSchemes, groupingMode)
      : []),
    [filteredSchemes, groupingMode, isInstitutionalAdminSupervisor, viewMode],
  );

  const handleDownloadDocx = async (schemeId: number) => {
    const plan = schemes.find((row) => row.id === schemeId);
    if (!selectSchemeApplication(plan ?? null, null, false)) {
      router.push(`/schemes/${schemeId}`);
      return;
    }
    try {
      setActionError(null);
      setDownloadingId(schemeId);
      await downloadSchemeDocx(schemeId);
    } catch (err) {
      setActionError(resolveErrorMessage(err, 'Could not download the Word document.'));
    } finally {
      setDownloadingId(null);
    }
  };

  if (institutionComplianceMode) {
    return <SchemeComplianceOverview />;
  }

  if (loading) {
    return <LoadingSpinner message="Loading schemes of work..." fullScreen={false} />;
  }

  if (error) {
    return <ErrorState message={error} fullScreen={false} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold theme-text">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm theme-subtle">{subtitle}</p>
        </div>
        {safeReturnTo ? (
          <Link href={safeReturnTo}>
            <Button type="button" variant="ghost" size="sm">
              {backLabel}
            </Button>
          </Link>
        ) : null}
        {showCreateDraft ? (
          <Link href={createSchemeHref}>
            <Button type="button">
              <Plus className="h-4 w-4" />
              {createButtonLabel}
            </Button>
          </Link>
        ) : null}
      </div>

      {isInstitutionalAdminSupervisor ? (
        <Card>
          <div className="space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <h2 className="text-base font-semibold theme-text">Workspace mode</h2>
                <p className="text-sm theme-subtle">
                  Admin supervision shows organization work by class, instructor, and subject.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === 'admin_supervision' ? 'secondary' : 'ghost'}
                  onClick={() => setViewMode('admin_supervision')}
                >
                  Admin supervision
                </Button>
                {canUseTeacherModeAsAdmin ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'my_teaching' ? 'secondary' : 'ghost'}
                    onClick={() => setViewMode('my_teaching')}
                  >
                    My Teaching
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                Admin supervision shows organization work by class, instructor, and subject.
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
                Use My Teaching to view only your own teaching work.
              </div>
            </div>

            {viewMode === 'admin_supervision' ? (
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold theme-text">Grouping</h3>
                  <p className="text-sm theme-subtle">
                    {groupingMode === 'instructor'
                      ? 'Instructor view starts from teacher workload.'
                      : "Class view starts from learners' classroom context."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={groupingMode === 'class' ? 'secondary' : 'ghost'}
                    onClick={() => setGroupingMode('class')}
                  >
                    Class view
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={groupingMode === 'instructor' ? 'secondary' : 'ghost'}
                    onClick={() => setGroupingMode('instructor')}
                  >
                    Instructor view
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      {actionError ? (
        <ErrorBanner
          title="Download failed"
          message={actionError}
          onDismiss={() => setActionError(null)}
        />
      ) : null}

      <Card>
        <div className={`grid grid-cols-1 gap-4 ${isInstitutionalAdminSupervisor && viewMode === 'admin_supervision' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search schemes"
            label="Search"
          />
          <Select
              label="Scheme use"
              value={usageFilter}
              onChange={(event) => { setUsageFilter(event.target.value as 'active' | 'unused' | 'archived' | 'all'); updateDiscoveryFilter('usage', event.target.value); }}
              options={[{ value: 'active', label: 'Assigned to classes' }, { value: 'unused', label: 'Not assigned to any class' }, { value: 'archived', label: 'Archived schemes' }, { value: 'all', label: 'All schemes' }]}
            />
            <Select
            label="Term"
            value={allTerms ? 'all' : selectedTermId ? String(selectedTermId) : ''}
            onChange={(event) => handleTermFilterChange(event.target.value)}
            options={[
              { value: '', label: selectedTermId ? 'Use active term' : 'No term selected' },
              { value: 'all', label: 'All permitted terms' },
              ...terms.map((term) => ({
                value: String(term.id),
                label: formatWorkTermOptionLabel(term),
              })),
            ]}
          />
          {effectiveMyTeachingMode ? (
            <Select
              label="Class subject"
              value={cohortSubjectFilter}
              onChange={(event) => { setCohortSubjectFilter(event.target.value); updateDiscoveryFilter('cohort_subject', event.target.value); }}
              options={[
                { value: '', label: 'All class subjects' },
                ...visibleAssignedCohortSubjectOptions.map((option) => ({
                  value: String(option.id),
                  label: option.label,
                })),
              ]}
            />
          ) : (
            <Select
              label="Subject"
              value={subjectFilter}
              onChange={(event) => { setSubjectFilter(event.target.value); updateDiscoveryFilter('subject', event.target.value); }}
              options={[
                { value: '', label: 'All subjects' },
                ...subjects.map((subject) => ({ value: String(subject.id), label: subject.name })),
              ]}
            />
          )}
          <Select
            label="Class"
            value={cohortFilter}
            onChange={(event) => { setCohortFilter(event.target.value); updateDiscoveryFilter('cohort', event.target.value); }}
            options={[
              { value: '', label: 'All classes' },
              ...availableCohorts.map((cohort) => ({ value: String(cohort.id), label: cohort.name })),
            ]}
          />
          {isInstitutionalAdminSupervisor && viewMode === 'admin_supervision' ? (
            <Select
              label="Instructor"
              value={instructorFilter}
              onChange={(event) => setInstructorFilter(event.target.value)}
              options={[
                { value: '', label: 'All instructors' },
                ...instructorOptions,
              ]}
            />
          ) : null}
        </div>
      </Card>

      {filteredSchemes.length === 0 ? (
        <Card className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-700">
            <BookOpen className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-lg font-semibold theme-text">
              {search || selectedTermId || cohortSubjectFilter || subjectFilter || cohortFilter || (viewMode === 'admin_supervision' && instructorFilter)
                ? 'No schemes match these filters'
                : 'No schemes created yet'}
            </h2>
            <p className="mt-1 text-sm theme-subtle">
              {usageFilter === 'unused'
                ? 'No unassigned schemes match these filters. Choose All permitted terms to find plans from an earlier term; historical plans remain read-only.'
                : usageFilter === 'archived'
                  ? 'No archived plans match these filters. Choose All permitted terms to review earlier archives.'
                : viewMode === 'my_teaching'
                ? 'No schemes are visible in your My Teaching view yet.'
                : isInstitutionalAdminSupervisor
                  ? 'Generated schemes will appear here by class, subject, and responsible instructor.'
                  : 'Create a draft scheme from your term plan.'}
            </p>
          </div>
          {showCreateDraft ? (
            <div className="flex justify-center">
              <Link href={createSchemeHref}>
                <Button type="button">
                  <Plus className="h-4 w-4" />
                  {createButtonLabel}
                </Button>
              </Link>
            </div>
          ) : null}
        </Card>
      ) : isInstitutionalAdminSupervisor && viewMode === 'admin_supervision' ? (
        adminGroupedSchemes.map((group) => (
          <section key={group.key} className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <SectionHeading title={group.label} description={group.description} />
              <Badge variant="blue" size="sm">
                {group.itemCount} scheme{group.itemCount === 1 ? '' : 's'}
              </Badge>
            </div>

            {group.sections.map((section) => (
              <div key={section.key} className="space-y-3 rounded-xl border border-gray-200 bg-gray-50/50 p-4">
                <div className="flex flex-col gap-1">
                  <h3 className="text-base font-semibold theme-text">{section.label}</h3>
                  <p className="text-sm theme-subtle">{section.description}</p>
                </div>

                <div className="grid gap-4">
                  {section.items.map((scheme) => (
                    <SchemeCard
                      includeRetained={usageFilter !== 'active'}
                      key={scheme.id}
                      scheme={scheme}
                      downloading={downloadingId === scheme.id}
                      onDownloadDocx={() => void handleDownloadDocx(scheme.id)}
                      openLabel="Instructor progress"
                      onOpen={() => {
                        if (!scheme.teacher) {
                          router.push(`/schemes/${scheme.id}`);
                          return;
                        }
                        const params = new URLSearchParams({ section: 'schemes' });
                        if (scheme.cohort) {
                          params.set('cohort', String(scheme.cohort));
                        }
                        if (scheme.cohort_subject) {
                          params.set('cohort_subject', String(scheme.cohort_subject));
                        }
                        router.push(`/admin/instructors/${scheme.teacher}/progress?${params.toString()}`);
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))
      ) : (
        groupedSchemes.map(([outerLabel, groups]) => (
          <section key={outerLabel} className="space-y-4">
            <SectionHeading
              title={outerLabel}

            />

            {Array.from(groups.entries()).map(([innerLabel, schemesInGroup]) => {
              const title = multipleActiveCurricula ? innerLabel.split(':::')[0] : innerLabel;
              const description = multipleActiveCurricula
                ? innerLabel.split(':::')[1]
                : '';

              return (
                <div key={`${outerLabel}-${innerLabel}`} className="space-y-3">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-semibold theme-text">{title}</h3>
                    <p className="text-sm theme-subtle">{description}</p>
                  </div>

                  <div className="grid gap-4">
                    {schemesInGroup.map((scheme) => (
                      <SchemeCard
                      includeRetained={usageFilter !== 'active'}
                        key={scheme.id}
                        scheme={scheme}
                        downloading={downloadingId === scheme.id}
                        onDownloadDocx={() => void handleDownloadDocx(scheme.id)}
                        returnTo={workspaceHref} onOpen={() => router.push(`/schemes/${scheme.id}?${new URLSearchParams({ returnTo: workspaceHref })}`)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </section>
        ))
      )}
    </div>
  );
}
