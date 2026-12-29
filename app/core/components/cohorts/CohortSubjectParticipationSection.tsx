'use client';

import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { Badge } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';
import { ActionMenu } from '@/app/components/ui/ActionMenu';
import { ClassActionsMobile, type ClassActionsMobileItem } from '@/app/core/components/cohorts/ClassActionsMobile';
import type { CohortSubject } from '@/app/core/types/academic';
import type { CohortSubjectParticipationSummary } from '@/app/core/hooks/useCohortSubjectParticipation';
import {
    withCohortSubjectActionMobilePresentation,
    type CohortSubjectActionMobileGroup,
    type CohortSubjectActionMobileIcon,
} from '@/app/core/components/academic/cohorts/cohortSubjectActions';

export interface CohortSubjectAction {
    label: string;
    href: string;
    mobileGroup?: CohortSubjectActionMobileGroup;
    mobileIcon?: CohortSubjectActionMobileIcon;
    mobileLabel?: string;
    variant?: 'primary' | 'secondary';
}

interface CohortSubjectParticipationSectionProps {
    cohortSubjects: CohortSubject[];
    summaries: Record<number, CohortSubjectParticipationSummary>;
    loading: boolean;
    error?: string | null;
    emptyMessage?: string;
    canManageInstructors?: boolean;
    canLinkSubjects?: boolean;
    linkSubjectsLabel?: string;
    linkSubjectsDisabledReason?: string | null;
    onLinkSubjects?: () => void;
    buildInstructorHref?: (subject: CohortSubject) => string;
    buildSubjectLearnersHref?: (subject: CohortSubject) => string;
    showInstructorColumn?: boolean;
    buildSubjectActions?: (subject: CohortSubject) => CohortSubjectAction[];
}

function getInstructorLabel(summary: CohortSubjectParticipationSummary | undefined) {
  if (!summary) {
    return 'Loading instructor...';
  }

  if (summary.instructorState === 'assigned') {
    return summary.instructorName ?? 'Assigned';
  }

  if (summary.instructorState === 'unassigned') {
    return 'No instructor assigned';
  }

  return 'Instructor unavailable';
}

function getParticipationCount(summary: CohortSubjectParticipationSummary | undefined) {
    if (!summary) {
        return 'Loading cohort subject participation...';
    }

    if (!summary.counts) {
        return 'Unavailable';
    }

    return String(summary.counts.enrolled);
}

export function buildCohortSubjectActionMenuItems({
    subjectLearnersHref,
    subjectActions,
    instructorHref,
}: {
    subjectLearnersHref: string;
    subjectActions: CohortSubjectAction[];
    instructorHref?: string | null;
}): ClassActionsMobileItem[] {
    return [
        withCohortSubjectActionMobilePresentation({
            label: 'Manage learners',
            href: subjectLearnersHref,
        }),
        ...subjectActions.map((action) => withCohortSubjectActionMobilePresentation(action)),
        ...(instructorHref ? [withCohortSubjectActionMobilePresentation({
            label: 'Assign/Manage Instructor',
            href: instructorHref,
        })] : []),
    ];
}

export function CohortSubjectParticipationSection({
    cohortSubjects,
    summaries,
    loading,
    error,
    emptyMessage = 'No cohort subjects have been configured for this cohort yet. Add cohort subjects before managing subject participation.',
    canManageInstructors = false,
    canLinkSubjects = false,
    linkSubjectsLabel = 'Link Subject to Cohort',
    linkSubjectsDisabledReason = null,
    onLinkSubjects,
    buildInstructorHref,
    buildSubjectLearnersHref,
    showInstructorColumn = true,
    buildSubjectActions,
}: CohortSubjectParticipationSectionProps) {
    const linkSubjectsDisabled = Boolean(linkSubjectsDisabledReason);

    return (
        <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1">
                    <h2 className="text-xl font-semibold theme-text">Teaching subjects ({cohortSubjects.length})</h2>
                    <p className="text-sm theme-muted">Manage subject learners and open teaching workflows.</p>
                </div>
                {canLinkSubjects && onLinkSubjects ? (
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={onLinkSubjects}
                        disabled={linkSubjectsDisabled}
                        title={linkSubjectsDisabledReason ?? undefined}
                        className="w-full sm:w-auto"
                    >
                        {linkSubjectsLabel}
                    </Button>
                ) : null}
            </div>

            <div className="space-y-4">
                {linkSubjectsDisabledReason ? (
                    <div className="rounded-lg theme-warning-surface p-4 text-sm text-[color:var(--color-warning)]">
                        {linkSubjectsDisabledReason}
                    </div>
                ) : null}

                {error ? (
                    <div className="rounded-lg theme-danger-surface p-4 text-sm text-[color:var(--color-danger)]">
                        {error}
                    </div>
                ) : null}

                {loading ? (
                    <div className="rounded-lg border border-dashed theme-border px-4 py-8 text-center text-sm theme-muted">
                        Loading cohort subjects...
                    </div>
                ) : null}

                {!loading && cohortSubjects.length === 0 ? (
                    <div className="rounded-lg border border-dashed theme-border px-4 py-8 text-center">
                        <p className="text-sm theme-muted">
                            {emptyMessage}
                        </p>
                        {canLinkSubjects && onLinkSubjects && !linkSubjectsDisabled ? (
                            <div className="mt-4 flex justify-center">
                                <Button type="button" onClick={onLinkSubjects}>
                                    {linkSubjectsLabel}
                                </Button>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {!loading && cohortSubjects.length > 0 ? (
                    <div className="grid gap-4 lg:grid-cols-2">
                        {cohortSubjects.map((subject) => {
                            const summary = summaries[subject.id];
                            const subjectActions = buildSubjectActions?.(subject) ?? [];
                            const subjectLearnersHref = buildSubjectLearnersHref?.(subject) ?? `/academic/cohort-subjects/${subject.id}/learners`;
                            const instructorHref = canManageInstructors && buildInstructorHref
                                ? buildInstructorHref(subject)
                                : null;
                            const mobileActionItems = buildCohortSubjectActionMenuItems({
                                subjectLearnersHref,
                                subjectActions,
                                instructorHref,
                            });

                            return (
                                <div
                                    key={subject.id}
                                    id={`subject-${subject.id}`}
                                    className="theme-card min-w-0 rounded-xl p-4 sm:p-5"
                                >
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="text-base font-semibold theme-text">{subject.subject_name}</h3>
                                                <Badge variant="info">{subject.subject_code}</Badge>
                                                {subject.is_compulsory ? <Badge variant="default">Compulsory</Badge> : null}
                                            </div>

                                            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm theme-muted">
                                                <p><span className="sr-only">Participating Learners: </span>{getParticipationCount(summary)} learners</p>
                                                {showInstructorColumn ? (
                                                    <p><span className="sr-only">Current Instructor: </span>{getInstructorLabel(summary)}</p>
                                                ) : null}
                                            </div>
                                        </div>

                                        <ClassActionsMobile
                                            actions={mobileActionItems}
                                            subjectName={subject.subject_name}
                                        />

                                        <div className="hidden flex-wrap gap-2 md:flex">
                                            <Link
                                                href={subjectLearnersHref}
                                                className="w-auto"
                                            >
                                                <Button>
                                                    <BookOpen className="h-4 w-4" />
                                                    Manage learners
                                                </Button>
                                            </Link>
                                            {subjectActions.find((action) => action.label === 'Record lesson') ? (
                                                <Link href={subjectActions.find((action) => action.label === 'Record lesson')!.href}><Button variant="secondary">Record lesson</Button></Link>
                                            ) : null}
                                            {subjectActions.length > 0 || instructorHref ? (
                                                <ActionMenu
                                                    buttonLabel="More"
                                                    ariaLabel={`More actions for ${subject.subject_name}`}
                                                    items={[
                                                        ...subjectActions.filter((action) => !['Record lesson', 'Assignments', 'Assessments', 'View CBC content', 'Open subject report'].includes(action.label)).map((action) => ({ label: action.label, href: action.href })),
                                                        ...(instructorHref ? [{ label: 'Assign/Manage Instructor', href: instructorHref }] : []),
                                                    ]}
                                                />
                                            ) : null}
                                        </div>
                                        {subjectActions.length > 0 ? (
                                            <div className="hidden grid-cols-2 gap-2 md:grid">
                                                {subjectActions.filter((action) => ['Assignments', 'Assessments', 'View CBC content', 'Open subject report'].includes(action.label)).map((action) => (
                                                    <Link key={action.href} href={action.href} className="theme-focus-ring rounded-lg border theme-border p-3 text-sm font-medium theme-text transition-colors theme-hover-surface">{action.label === 'Open subject report' ? 'Subject report' : action.label}</Link>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : null}
            </div>
        </section>
    );
}
