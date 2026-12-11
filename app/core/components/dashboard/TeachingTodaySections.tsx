'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/app/components/ui/Button';
import type { Session } from '@/app/core/types/session';
import type { TeachingActionItem, TeachingActionQueue } from '@/app/core/lib/teachingActionQueue';
import type { InstructorAttendanceRiskItem } from '@/app/core/types/reporting';

export function previewWithRecommendation<T>(
  items: T[],
  recommended: (item: T) => boolean,
  limit = 4,
): T[] {
  const index = items.findIndex(recommended);
  return index >= limit
    ? items.filter((_, i) => i < limit - 1 || i === index)
    : items.slice(0, limit);
}

export function partitionTeachingRows(sessions: Session[], queue: TeachingActionQueue) {
  const today = [...new Map(sessions.map((session) => [session.id, session])).values()].sort(
    (a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? ''),
  );
  const ids = new Set(today.map((session) => session.id));
  return {
    today,
    earlier: queue.actions.filter((action) => action.session && !ids.has(action.session.id)),
    tasks: queue.actions.filter(
      (action) => action.objectType === 'assignment' || action.objectType === 'assessment',
    ),
  };
}

export function sessionRowCopy(session: Session, action?: TeachingActionItem) {
  if (session.status === 'COMPLETED')
    return {
      status: 'Completed',
      reason: '',
      label: 'View record',
      href: `/sessions/${session.id}`,
    };
  if (session.schedule_state === 'SCHEDULED_OVERDUE')
    return {
      status: 'Not started',
      reason: 'Start time has passed',
      label: 'Open lesson',
      href: `/sessions/${session.id}`,
    };
  const canAdvance = session.viewer_actions?.can_advance_teaching_record === true;
  return {
    status: session.workflow_summary?.stage_label ?? action?.stageLabel ?? 'Scheduled',
    reason: '',
    label: canAdvance && action ? action.primaryLabel : 'Open lesson',
    href: canAdvance && action ? action.primaryHref : `/sessions/${session.id}`,
  };
}

const sections = ['Today', 'Learner work', 'Attendance', 'Support'] as const;
type Section = (typeof sections)[number];

export function TeachingTodaySections({
  sessions,
  queue,
  attendance,
  attendanceCount,
  attendanceError,
  error,
  supportCount,
  supportGroups,
  attendanceLoading = false,
  workLoading = false,
  supportUnavailable = false,
}: {
  supportUnavailable?: boolean;
  attendanceLoading?: boolean;
  workLoading?: boolean;
  sessions: Session[];
  queue: TeachingActionQueue;
  attendance: InstructorAttendanceRiskItem[];
  attendanceCount: number;
  attendanceError: string | null;
  error: string | null;
  supportCount: number;
  supportGroups: Array<{ name: string; learners: number[] }>;
}) {
  const [section, setSection] = useState<Section>('Today');
  const [filter, setFilter] = useState('Assignments');
  const [expanded, setExpanded] = useState(false);
  const { today, earlier, tasks } = partitionTeachingRows(sessions, queue);
  const recommended = queue.primaryAction;
  const isRecommended = (action: TeachingActionItem) => action.objectKey === recommended?.objectKey;
  const visibleToday = expanded
    ? today
    : previewWithRecommendation(today, (session) => recommended?.session?.id === session.id);
  const filtered = tasks.filter(
    (action) => action.objectType === (filter === 'Assignments' ? 'assignment' : 'assessment'),
  );
  const groups = new Map<number, InstructorAttendanceRiskItem[]>();
  attendance.forEach((item) =>
    groups.set(item.cohort_id, [...(groups.get(item.cohort_id) ?? []), item]),
  );
  const counts = [
    today.length,
    new Set(tasks.map((action) => action.objectKey)).size,
    attendanceCount,
    supportCount,
  ];
  const actionRow = (action: TeachingActionItem) => (
    <div
      key={action.objectKey}
      className={`flex flex-col gap-3 border-b theme-border py-4 sm:flex-row sm:items-center sm:justify-between ${isRecommended(action) ? 'theme-surface-muted' : ''}`}
    >
      <div className="min-w-0">
        <p className="font-medium theme-text">
          {action.assignmentWork?.title ??
            action.assessment?.name ??
            action.session?.lesson_plan_title ??
            action.session?.title ??
            action.title}
        </p>
        <p className="text-sm theme-muted">
          {action.stageLabel} - {action.description}
        </p>
      </div>
      <Link
        className="shrink-0 self-start"
        href={
          action.session && !action.session.viewer_actions?.can_advance_teaching_record
            ? `/sessions/${action.session.id}`
            : action.primaryHref
        }
      >
        <Button size="sm">
          {action.session && !action.session.viewer_actions?.can_advance_teaching_record
            ? 'Open lesson'
            : action.primaryLabel}
        </Button>
      </Link>
    </div>
  );
  const urgentSection =
    recommended &&
    !recommended.session &&
    (recommended.objectType === 'assignment' || recommended.objectType === 'assessment')
      ? 'Learner work'
      : null;
  return (
    <section className="min-w-0 rounded-xl border theme-border theme-surface p-4 sm:p-6">
      <div
        role="tablist"
        aria-label="Teaching sections"
        className="flex flex-wrap gap-2 border-b theme-border pb-4"
      >
        {sections.map((name, index) => (
          <button
            key={name}
            id={`teaching-tab-${index}`}
            role="tab"
            aria-selected={section === name}
            aria-controls={`teaching-panel-${index}`}
            tabIndex={section === name ? 0 : -1}
            onKeyDown={(event) => {
              const next =
                event.key === 'ArrowRight'
                  ? (index + 1) % 4
                  : event.key === 'ArrowLeft'
                    ? (index + 3) % 4
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? 3
                        : null;
              if (next !== null) {
                event.preventDefault();
                setSection(sections[next]);
                setExpanded(false);
                document.getElementById(`teaching-tab-${next}`)?.focus();
              }
            }}
            onClick={() => {
              setSection(name);
              setExpanded(false);
            }}
            className={`rounded-lg px-3 py-2 text-sm theme-focus-ring ${section === name ? 'theme-surface-muted font-semibold' : 'theme-muted'}`}
          >
            {name} -{' '}
            {(index === 2 && attendanceLoading) || ((index === 1 || index === 3) && workLoading)
              ? 'Updating'
              : (error && index < 2) ||
                  (attendanceError && index === 2) ||
                  ((error || supportUnavailable) && index === 3)
                ? 'Unavailable'
                : `${counts[index]}${index === 0 ? ' lessons' : index === 1 ? ' tasks shown' : index === 3 ? ' learners shown' : ' learners'}`}
            {urgentSection === name ? '  -  Attention' : ''}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`teaching-panel-${sections.indexOf(section)}`}
        aria-labelledby={`teaching-tab-${sections.indexOf(section)}`}
        tabIndex={0}
      >
        {error && (
          <p role="status" className="py-3 text-sm theme-muted">
            Teaching data could not be refreshed. Available records are retained. Refresh to retry;
            counts may be incomplete.
          </p>
        )}
        {section === 'Today' && (
          <>
            {!error && today.length > 0 && (
              <p className="pt-4 text-sm theme-muted">
                {today.filter((session) => session.status === 'COMPLETED').length} of {today.length}{' '}
                lessons completed today
              </p>
            )}
            {visibleToday.map((session) => {
              const action = queue.actions.find((item) => item.session?.id === session.id);
              const copy = sessionRowCopy(session, action);
              return (
                <div
                  key={session.id}
                  className={`flex flex-col gap-3 border-b theme-border py-4 sm:flex-row sm:items-center ${recommended?.session?.id === session.id ? 'theme-surface-muted' : ''}`}
                >
                  <span className="text-sm theme-muted sm:w-24 sm:shrink-0">
                    {session.start_time?.slice(0, 5) ?? 'Time not set'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium theme-text">
                      {session.lesson_plan_id ? (
                        <Link href={`/lesson-plans/${session.lesson_plan_id}`}>
                          {session.lesson_plan_title || session.title || session.subject_name}
                        </Link>
                      ) : (
                        session.title || session.subject_name
                      )}
                    </p>
                    <p className="text-sm theme-muted">
                      {session.cohort_name} - {session.subject_name}
                    </p>
                    <p className="text-sm theme-muted">
                      {recommended?.session?.id === session.id ? 'Recommended - ' : ''}
                      {copy.status}
                      {copy.reason ? `  -  ${copy.reason}` : ''}
                    </p>
                  </div>
                  <Link className="self-start sm:self-center" href={copy.href}>
                    <Button
                      size="sm"
                      variant={session.status === 'COMPLETED' ? 'ghost' : 'primary'}
                    >
                      {copy.label}
                    </Button>
                  </Link>
                </div>
              );
            })}
            {!today.length && !error && (
              <p className="py-6 theme-muted">No lessons scheduled today.</p>
            )}
            {today.length > 4 && (
              <Button size="sm" variant="ghost" onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show fewer' : `View all ${today.length} lessons`}
              </Button>
            )}
            {earlier.length > 0 && (
              <details className="mt-5">
                <summary className="cursor-pointer text-sm font-medium theme-text">
                  Earlier unfinished lessons - {earlier.length}
                </summary>
                {earlier.map(actionRow)}
              </details>
            )}
            <Link className="mt-4 inline-block text-sm theme-muted underline" href="/sessions">
              Teaching record and history
            </Link>
          </>
        )}
        {section === 'Learner work' && (
          <>
            {workLoading && (
              <p role="status" className="py-3 text-sm theme-muted">
                Updating learner work...
              </p>
            )}
            <div className="flex gap-2 py-4">
              {['Assignments', 'Assessments'].map((name) => (
                <Button
                  key={name}
                  size="sm"
                  variant={filter === name ? 'primary' : 'ghost'}
                  onClick={() => {
                    setFilter(name);
                    setExpanded(false);
                  }}
                >
                  {name} -{' '}
                  {
                    tasks.filter(
                      (action) =>
                        action.objectType ===
                          (name === 'Assignments' ? 'assignment' : 'assessment') &&
                        typeof action.objectId === 'number',
                    ).length
                  }
                </Button>
              ))}
            </div>
            {recommended &&
              filtered.every((action) => !isRecommended(action)) &&
              tasks.some(isRecommended) && (
                <button
                  className="mb-3 text-sm underline theme-muted"
                  onClick={() =>
                    setFilter(
                      recommended.objectType === 'assessment' ? 'Assessments' : 'Assignments',
                    )
                  }
                >
                  Recommended next: {recommended.primaryLabel}
                </button>
              )}
            <p className="text-xs theme-muted">
              Available tasks are shown; list and score previews may be incomplete.
            </p>
            {(expanded ? filtered : previewWithRecommendation(filtered, isRecommended)).map(
              actionRow,
            )}
            {!filtered.length && !error && !workLoading && (
              <p className="py-6 theme-muted">
                No {filter.toLowerCase()} in the available workload.
              </p>
            )}
            {filtered.length > 4 && (
              <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show fewer' : 'View all'}
              </Button>
            )}
            <div className="flex gap-4 py-4 text-sm underline">
              <Link href="/academic/cohorts">All assignment work</Link>
              <Link href="/assessments">All assessments</Link>
            </div>
          </>
        )}
        {section === 'Attendance' && (
          <>
            {attendanceLoading && (
              <p role="status" className="py-3 text-sm theme-muted">
                Updating attendance follow-up...
              </p>
            )}
            {attendanceError ? (
              <p role="status" className="py-4 theme-muted">
                Attendance follow-up could not be refreshed. Open the attendance report or refresh
                to retry.
              </p>
            ) : null}
            {[...groups.values()].map((items) => (
              <div
                key={items[0].cohort_id}
                className="flex flex-col justify-between gap-3 border-b theme-border py-4 sm:flex-row"
              >
                <div>
                  <p className="font-medium theme-text">
                    {items[0].cohort_name} - {new Set(items.map((item) => item.student_id)).size}{' '}
                    learners
                  </p>
                  <p className="text-sm theme-muted">
                    {[...new Set(items.flatMap((item) => item.reasons))].join('  -  ')}
                  </p>
                </div>
                <Link
                  className="self-start"
                  href={`/reports/instructor/attendance-risk?cohort=${items[0].cohort_id}`}
                >
                  <Button size="sm">Follow up</Button>
                </Link>
              </div>
            ))}
            {!groups.size && !attendanceError && !attendanceLoading && (
              <p className="py-6 theme-muted">No attendance flags in the current report.</p>
            )}
            <Link
              className="inline-block py-4 text-sm underline"
              href="/reports/instructor/attendance-risk"
            >
              Attendance follow-up report
            </Link>
          </>
        )}
        {section === 'Support' && (
          <div className="py-5">
            {supportGroups.map((group) => (
              <div key={group.name} className="border-b theme-border py-4">
                <p className="font-medium theme-text">
                  {group.name} - {group.learners.length} learners
                </p>
                <p className="text-sm theme-muted">
                  Recent scores below the existing support threshold. Review learner context before
                  deciding follow-up.
                </p>
              </div>
            ))}
            <p className="text-sm theme-muted">
              {supportUnavailable
                ? 'Learner support populations are not included in Teaching Today. Open learner support for current needs and class context.'
                : error
                  ? 'Support data could not be refreshed. Review the learner support surface or refresh to retry.'
                  : supportCount > 0
                    ? 'Review the existing learner support surface for needs and reasons.'
                    : 'No support needs identified in the available data. Support data is limited to the current score preview.'}{' '}
              Attendance and support learners may overlap.
            </p>
            <Link className="mt-4 inline-block" href="/learners?filter=struggling">
              <Button size="sm">Review learner support</Button>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
