'use client';

// ============================================================================
// app/core/components/dashboard/InstructorDashboardWidgets.tsx
//
// Instructor-specific dashboard widgets — typed props, no any.
// Reuses MetricCard and AlertsBanner from AdminDashboardWidgets.
// ============================================================================

import { useRouter } from 'next/navigation';
import {
Calendar,Clock,Award,AlertCircle,RefreshCw,Target,ChevronRight,UserX,TrendingDown
} from 'lucide-react';
import type { Session } from '@/app/core/types/session';
import type { AssessmentScore } from '@/app/core/types/assessment';
import type { DashboardAlert } from '@/app/core/hooks/useAdminDashboard';
import {
getAssessmentTeachingObjectKey,
getSessionTeachingObjectKey,
type TeachingActionQueue,
} from '@/app/core/lib/teachingActionQueue';
import { themeClasses } from '@/app/core/theme/themeClasses';

const dashboardHeaderCardClass = `${themeClasses.dashboardCard} rounded-3xl p-8`;
const dashboardCardClass = `${themeClasses.dashboardCard} p-6`;

function getTodayScheduleStatusLabel(session: Session) {
    if (session.schedule_state === 'IN_PROGRESS_OVERDUE' || session.needs_completion) {
        return 'Needs closing';
    }

    if (session.status === 'IN_PROGRESS') {
        return 'Still open';
    }

    if (session.schedule_state === 'SCHEDULED_READY' || session.can_start_now) {
        return 'Ready to start';
    }

    if (session.schedule_state === 'SCHEDULED_OVERDUE') {
        return 'Needs attention';
    }

    if (session.status === 'COMPLETED' || session.schedule_state === 'COMPLETED') {
        return 'Completed';
    }

    return 'Scheduled';
}

// ── InstructorHeader ──────────────────────────────────────────────────────

interface InstructorHeaderProps {
    firstName: string;
    termName: string;
    yearName: string;
    lastRefresh: Date;
    onRefresh: () => void;
}

export function InstructorHeader({
    firstName, termName, yearName,
    lastRefresh, onRefresh,
}: InstructorHeaderProps) {
    return (
        <div className={dashboardHeaderCardClass}>
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl shadow-lg">
                        <Target className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-3xl md:text-4xl font-bold theme-text">
                            Welcome back, {firstName}!
                        </h1>
                        <p className="theme-muted mt-1 flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            {termName} - {yearName}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={onRefresh}
                        className="theme-focus-ring theme-button-ghost theme-hover-success rounded-xl p-3 transition-all duration-300 hover:scale-110"
                    >
                        <RefreshCw className="w-5 h-5" />
                    </button>

                    <div className={`${themeClasses.dashboardMutedPanel} hidden px-4 py-2 text-right lg:block`}>
                        <p className="text-sm font-semibold theme-text">
                            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                        </p>
                        <p className="text-xs theme-muted">
                            Updated {lastRefresh.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ── InstructorAlertsBanner ────────────────────────────────────────────────

interface InstructorAlertsBannerProps {
    alerts: DashboardAlert[];
}

export function InstructorAlertsBanner({ alerts }: InstructorAlertsBannerProps) {
    const router = useRouter();
    if (alerts.length === 0) return null;

    const styles: Record<DashboardAlert['type'], { container: string; accent: string }> = {
        error: {
            container: 'theme-danger-surface',
            accent: 'text-[color:var(--color-danger)]',
        },
        warning: {
            container: 'theme-warning-surface',
            accent: 'text-[color:var(--color-warning)]',
        },
        info: {
            container: 'theme-info-surface',
            accent: 'text-[color:var(--color-primary)]',
        },
        success: {
            container: 'theme-success-surface',
            accent: 'text-[color:var(--color-success)]',
        },
    };

    return (
        <div className={`${themeClasses.warningSurface} p-6`}>
            <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-orange-500 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-lg font-bold theme-text">Teaching Alerts</h2>
                <span className="ml-auto rounded-full px-3 py-1 text-xs font-bold theme-warning-surface text-[color:var(--color-warning)]">
                    {alerts.length} alert{alerts.length !== 1 ? 's' : ''}
                </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {alerts.map(alert => (
                    <div
                        key={alert.id}
                        onClick={() => router.push(alert.link)}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl p-4 transition-all hover:scale-[1.02] ${styles[alert.type].container}`}
                    >
                        <AlertCircle className={`w-5 h-5 flex-shrink-0 ${styles[alert.type].accent}`} />
                        <span className="flex-1 text-sm font-medium theme-text">{alert.message}</span>
                        <span className={`flex items-center gap-1 whitespace-nowrap text-sm font-bold ${styles[alert.type].accent}`}>
                            {alert.action}<ChevronRight className="w-4 h-4" />
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}






// ── TodayScheduleCard ─────────────────────────────────────────────────────

interface TodayScheduleCardProps {
    sessions: Session[];
    queue?: TeachingActionQueue;
}

export function TodayScheduleCard({ sessions, queue }: TodayScheduleCardProps) {
    const router = useRouter();
    const preview = sessions.slice(0, 4);

    if (preview.length === 0) {
        return null;
    }

    return (
        <div className={dashboardCardClass}>
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl">
                        <Calendar className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-xl font-bold theme-text">Today&apos;s Teaching Schedule</h3>
                </div>
                <button
                    onClick={() => router.push('/sessions')}
                    className="flex items-center gap-1 text-sm font-semibold text-[color:var(--color-success)] transition-all hover:gap-2 hover:opacity-80"
                >
                    View All →
                </button>
            </div>

            <div className="space-y-3">
                {preview.map((session) => {
                    const objectKey = getSessionTeachingObjectKey(session.id);
                    const isPrimaryActionObject = queue?.primaryAction?.objectKey === objectKey;
                    const queueAction = queue?.actions.find((action) => action.objectKey === objectKey);

                    return (
                        <div
                            key={session.id}
                            onClick={() => router.push(`/sessions/${session.id}`)}
                            className="group cursor-pointer rounded-xl p-4 theme-success-surface transition-all hover:scale-[1.02] hover:shadow-md"
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <Clock className="w-4 h-4 text-[color:var(--color-success)]" />
                                        <span className="font-bold theme-text">
                                            {session.start_time ?? 'TBA'} - {session.end_time ?? 'TBA'}
                                        </span>
                                    </div>
                                    <p className="font-semibold theme-text">{session.subject_name}</p>
                                    <p className="text-sm theme-muted">{session.cohort_name} - {session.venue || 'TBA'}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="hidden text-sm font-semibold text-[color:var(--color-success)] md:inline">
                                        {isPrimaryActionObject
                                            ? 'Action shown above'
                                            : queueAction?.stageLabel ?? getTodayScheduleStatusLabel(session)}
                                    </span>
                                    <span className="text-sm font-semibold text-[color:var(--color-success)] md:hidden">
                                        {isPrimaryActionObject ? 'Shown above' : 'Open'}
                                    </span>
                                    <ChevronRight className="w-5 h-5 theme-subtle transition-colors group-hover:text-[color:var(--color-success)]" />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ── LearnersAtRisk ────────────────────────────────────────────────────────

interface LearnersAtRiskProps {
    needsSupport: number;
    attendanceRiskCount: number;
    attendanceRiskLearnerCount: number;
    attendanceRiskLoading: boolean;
    attendanceRiskError: string | null;
}

export function shouldRenderLearnerRiskMemory({
    needsSupport,
    attendanceRiskCount,
    attendanceRiskLearnerCount,
}: Pick<LearnersAtRiskProps, 'needsSupport' | 'attendanceRiskCount' | 'attendanceRiskLearnerCount'>): boolean {
    return needsSupport > 0 || attendanceRiskCount > 0 || attendanceRiskLearnerCount > 0;
}

export function LearnersAtRisk({
    needsSupport,
    attendanceRiskCount,
    attendanceRiskLearnerCount,
    attendanceRiskLoading,
    attendanceRiskError,
}: LearnersAtRiskProps) {
    const router = useRouter();
    const attendanceRiskPath = '/reports/instructor/attendance-risk';
    const attendanceRiskValue = attendanceRiskLearnerCount > 0
        ? attendanceRiskLearnerCount
        : attendanceRiskCount;
    const hasAttendanceRisk = attendanceRiskValue > 0;
    const hasAcademicSupportRisk = needsSupport > 0;
    const attendanceRiskDisabled = attendanceRiskLoading || attendanceRiskError !== null;

    if (!shouldRenderLearnerRiskMemory({ needsSupport, attendanceRiskCount, attendanceRiskLearnerCount })) {
        return null;
    }

    return (
        <div className={dashboardCardClass}>
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-gradient-to-br from-red-500 to-orange-600 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold theme-text">Learners Requiring Attention</h3>
            </div>
            <div className={`grid grid-cols-1 gap-4 ${hasAttendanceRisk && hasAcademicSupportRisk ? 'md:grid-cols-2' : ''}`}>
                {hasAttendanceRisk ? (
                    <button
                        type="button"
                        onClick={() => {
                            if (!attendanceRiskDisabled) {
                                router.push(attendanceRiskPath);
                            }
                        }}
                        disabled={attendanceRiskDisabled}
                        className={`p-5 rounded-xl border text-left transition-all ${
                            attendanceRiskDisabled
                                ? 'theme-warning-surface cursor-default'
                                : 'theme-warning-surface hover:scale-[1.02] hover:shadow-md'
                        }`}
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <UserX className="w-6 h-6 text-[color:var(--color-warning)]" />
                            <p className="font-bold theme-text">Attendance Risk</p>
                        </div>
                        {attendanceRiskLoading ? (
                            <div className="space-y-2">
                                <div className="h-8 w-20 rounded bg-orange-200/70 animate-pulse" />
                                <div className="h-3 w-40 rounded bg-orange-100 animate-pulse" />
                            </div>
                        ) : attendanceRiskError ? (
                            <>
                                <p className="text-sm font-medium theme-text">Could not load attendance risk</p>
                                <p className="mt-1 text-xs theme-muted">
                                    Try refreshing the dashboard.
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="mb-1 text-3xl font-bold text-[color:var(--color-warning)]">{attendanceRiskValue}</p>
                                <p className="text-xs theme-muted">
                                    Missing your lessons frequently
                                </p>
                            </>
                        )}
                    </button>
                ) : null}

                {hasAcademicSupportRisk ? (
                    <button
                        onClick={() => router.push('/learners?filter=struggling')}
                        className="rounded-xl p-5 text-left theme-danger-surface transition-all hover:scale-[1.02] hover:shadow-md"
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <TrendingDown className="w-6 h-6 text-[color:var(--color-danger)]" />
                            <p className="font-bold theme-text">Academic Struggle</p>
                        </div>
                        <p className="text-3xl font-bold text-red-600 mb-1">{needsSupport}</p>
                        <p className="text-xs theme-muted">Scoring below 50%</p>
                    </button>
                ) : null}
            </div>
        </div>
    );
}







interface AssessmentsSummaryCardProps {
    needsGrading: number;
    upcomingAssessments: number;
    pendingReviewRows: AssessmentScore[];
    queue?: TeachingActionQueue;
}

function getAssessmentDashboardWorkItems(queue?: TeachingActionQueue) {
    return (queue?.actions ?? []).filter((action) => (
        action.objectType === 'assessment'
        && action.source !== 'workspace_shortcut'
    ));
}

export function shouldRenderAssessmentsSummaryCard({
    needsGrading,
    pendingReviewRows,
    queue,
}: Pick<AssessmentsSummaryCardProps, 'needsGrading' | 'pendingReviewRows' | 'queue'>): boolean {
    return needsGrading > 0
        || pendingReviewRows.length > 0
        || getAssessmentDashboardWorkItems(queue).length > 0;
}

export function AssessmentsSummaryCard({
    needsGrading,
    upcomingAssessments,
    pendingReviewRows,
    queue,
}: AssessmentsSummaryCardProps) {
    const router = useRouter();
    const previewRows = pendingReviewRows.slice(0, 4);
    const assessmentWorkItems = getAssessmentDashboardWorkItems(queue);
    const lifecycleWorkItems = assessmentWorkItems.filter((action) => action.source !== 'assessment_review');
    const reviewCount = Math.max(needsGrading, pendingReviewRows.length);
    const firstLifecycleAction = lifecycleWorkItems[0] ?? null;
    const primaryAssessmentObjectKey = queue?.primaryAction?.objectType === 'assessment'
        ? queue.primaryAction.objectKey
        : null;

    if (!shouldRenderAssessmentsSummaryCard({ needsGrading, pendingReviewRows, queue })) {
        return null;
    }

    return (
        <div className={dashboardCardClass}>
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl">
                    <Award className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold theme-text">Assessments &amp; Grading</h3>
            </div>
            <div className={`grid gap-3 ${reviewCount > 0 && lifecycleWorkItems.length > 0 ? 'sm:grid-cols-2' : ''}`}>
                {reviewCount > 0 ? (
                    <button
                        type="button"
                        onClick={() => router.push('/assessments?status=pending')}
                        className="rounded-xl p-4 text-left theme-warning-surface transition-all hover:scale-[1.02] hover:shadow-md"
                    >
                        <p className="text-xs font-medium uppercase tracking-wide text-amber-700">Needs review</p>
                        <p className="mt-2 text-3xl font-bold text-amber-700">{reviewCount}</p>
                        <p className="mt-1 text-xs theme-muted">Open learner score review.</p>
                    </button>
                ) : null}
                {lifecycleWorkItems.length > 0 ? (
                    <button
                        type="button"
                        onClick={() => router.push(firstLifecycleAction?.primaryHref ?? '/assessments')}
                        className="rounded-xl p-4 text-left theme-info-surface transition-all hover:scale-[1.02] hover:shadow-md"
                    >
                        <p className="text-xs font-medium uppercase tracking-wide text-blue-700">Active work</p>
                        <p className="mt-2 text-3xl font-bold text-blue-700">{lifecycleWorkItems.length}</p>
                        <p className="mt-1 text-xs theme-muted">
                            {upcomingAssessments > 0
                                ? `${upcomingAssessments} due in the next week.`
                                : 'Draft or active until finalized.'}
                        </p>
                    </button>
                ) : null}
            </div>
            {reviewCount > 0 ? (
                <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold theme-text">Review queue</p>
                        {reviewCount > previewRows.length && previewRows.length > 0 ? (
                            <span className="text-xs theme-muted">
                                Showing {previewRows.length} of {reviewCount}
                            </span>
                        ) : null}
                    </div>
                    {previewRows.length > 0 ? (
                        <div className="space-y-2">
                            {previewRows.map((score) => (
                                <button
                                    key={score.id}
                                    type="button"
                                    onClick={() => router.push(`/assessments/${score.assessment}?focus=score-entry&student=${score.student}`)}
                                    className="w-full rounded-xl border theme-border bg-white/70 px-4 py-3 text-left transition-all hover:scale-[1.01] hover:shadow-sm"
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold theme-text">
                                                {score.student_name}
                                            </p>
                                            <p className="truncate text-xs theme-muted">
                                                {score.assessment_name}
                                            </p>
                                        </div>
                                        <span className="rounded-full bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-700">
                                            {primaryAssessmentObjectKey === getAssessmentTeachingObjectKey(score.assessment)
                                                ? 'Action shown above'
                                                : score.status_display || 'Pending review'}
                                        </span>
                                    </div>
                                    <p className="mt-2 text-xs theme-muted">
                                        {score.score == null && score.rubric_level == null
                                            ? 'Score, rubric level, or review status still needs to be recorded.'
                                            : 'Open this learner row to finish the review.'}
                                    </p>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => router.push('/assessments?status=pending')}
                            className="w-full rounded-xl border theme-border bg-white/70 px-4 py-3 text-left transition-all hover:scale-[1.01] hover:shadow-sm"
                        >
                            <p className="text-sm font-semibold theme-text">Open assessment review queue</p>
                            <p className="mt-1 text-xs theme-muted">
                                {reviewCount} learner score{reviewCount === 1 ? '' : 's'} need review.
                            </p>
                        </button>
                    )}
                </div>
            ) : null}

            {lifecycleWorkItems.length > 0 ? (
                <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold theme-text">Assessment work</p>
                        {lifecycleWorkItems.length > 4 ? (
                            <span className="text-xs theme-muted">
                                Showing 4 of {lifecycleWorkItems.length}
                            </span>
                        ) : null}
                    </div>
                    <div className="space-y-2">
                        {lifecycleWorkItems.slice(0, 4).map((action) => (
                            <button
                                key={action.dedupeKey}
                                type="button"
                                onClick={() => router.push(action.primaryHref)}
                                className="w-full rounded-xl border theme-border bg-white/70 px-4 py-3 text-left transition-all hover:scale-[1.01] hover:shadow-sm"
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold theme-text">
                                            {action.assessment?.name ?? action.title}
                                        </p>
                                        <p className="truncate text-xs theme-muted">
                                            {action.description}
                                        </p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-blue-100 px-2 py-1 text-[11px] font-semibold text-blue-700">
                                        {primaryAssessmentObjectKey === action.objectKey
                                            ? 'Action shown above'
                                            : action.stageLabel}
                                    </span>
                                </div>
                                <p className="mt-2 text-xs theme-muted">
                                    {action.primaryLabel}
                                </p>
                            </button>
                        ))}
                    </div>
                </div>
            ) : null}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button
                    type="button"
                    onClick={() => {
                        const firstPendingRow = previewRows[0];
                        if (
                            firstPendingRow
                            && primaryAssessmentObjectKey !== getAssessmentTeachingObjectKey(firstPendingRow.assessment)
                        ) {
                            router.push(`/assessments/${firstPendingRow.assessment}?focus=score-entry&student=${firstPendingRow.student}`);
                            return;
                        }
                        if (firstLifecycleAction) {
                            router.push(firstLifecycleAction.primaryHref);
                            return;
                        }
                        router.push('/assessments');
                    }}
                    className="theme-focus-ring theme-button-primary w-full rounded-lg px-4 py-2 text-sm font-semibold sm:w-auto"
                >
                    {previewRows.length > 0 && !primaryAssessmentObjectKey
                        ? 'Review now'
                        : firstLifecycleAction?.primaryLabel ?? 'Open assessments'}
                </button>
                <button
                    type="button"
                    onClick={() => router.push('/assessments')}
                    className="theme-focus-ring theme-button-secondary w-full rounded-lg px-4 py-2 text-sm font-semibold sm:w-auto"
                >
                    View assessments
                </button>
            </div>
        </div>
    );
}
