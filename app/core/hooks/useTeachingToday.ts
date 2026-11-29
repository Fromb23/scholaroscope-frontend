import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { useInstructorTeachingTodayDashboard } from '@/app/core/hooks/useDashboardQueries';
import {
    buildAssignmentTeachingActionItem,
    sortAssignmentTeachingTodayItems,
} from '@/app/core/lib/teachingActionQueue';
import type {
    AcademicSetupStatus,
    AcademicTermContextSummary,
    TeachingAssignment,
    Term,
    AcademicTodayModeEvent,
    TermCalendarEventType,
    AcademicTodayMode,
    AcademicTodayModeActionEligibility,
} from '@/app/core/types/academic';
import type { InstructorTeachingTodayDashboardResponse } from '@/app/core/api/dashboards';
import type { PendingAssessmentReviewWork } from '@/app/core/types/assessment';
import type {
    Session,
    SessionLifecycleReminder,
    SessionLifecycleReminderType,
} from '@/app/core/types/session';
import type { AssignmentTeachingTodayItem } from '@/app/core/types/assignments';

export type LearningDayState =
    | 'SETUP_BLOCKED'
    | 'NO_ACTIVE_TERM'
    | 'NO_ASSIGNMENT_FOR_ACTIVE_TERM'
    | 'MULTIPLE_CONTEXTS'
    | 'NORMAL_TEACHING_DAY'
    | 'EXAM_DAY'
    | 'MIDTERM_BREAK'
    | 'HOLIDAY'
    | 'PUBLIC_HOLIDAY'
    | 'SCHOOL_EVENT'
    | 'CLOSING_PERIOD';

export type TeachingTodayActionTone = 'info' | 'success' | 'warning' | 'danger';

export interface TeachingTodayAction {
    key: string;
    title: string;
    description: string;
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel?: string;
    secondaryHref?: string;
    tone: TeachingTodayActionTone;
    disabledReason?: string | null;
    session?: Session;
    assignmentWork?: AssignmentTeachingTodayItem;
}

export interface TeachingTodaySessionGroups {
    overdueOpen: Session[];
    active: Session[];
    ready: Session[];
    overdueScheduled: Session[];
    upcoming: Session[];
    completed: Session[];
    locked: Session[];
}

export type TeachingTodayIncompleteGroup =
    | 'STILL_OPEN'
    | 'NEEDS_COMPLETION'
    | 'FORGOTTEN_PREVIOUS_DAY'
    | 'NEEDS_ATTENTION_BEFORE_END';

export interface TeachingTodayIncompleteItem {
    id: string;
    group: TeachingTodayIncompleteGroup;
    session: Session;
    title: string;
    detail: string;
    missing: string[];
    actionLabel: string;
    actionHref: string;
    severity: 'info' | 'warning' | 'danger';
}

export interface TeachingTodayContext {
    todayKey: string;
    academicContexts: TeachingAcademicContext[];
    academicContextState: InstructorTeachingTodayDashboardResponse['academic_context_state'];
    currentTerm: AcademicTermContextSummary | Term | null;
    currentWeek: number | null;
    setupStatus: AcademicSetupStatus | null;
    calendarEventsToday: AcademicTodayModeEvent[];
    calendarAffectsLearning: boolean;
    todayMode: AcademicTodayMode | null;
    actionEligibility: TeachingTodayEligibility;
    normalTeachingExpected: boolean;
    learningDayState: LearningDayState;
    sessions: TeachingTodaySessionGroups;
    timeline: Session[];
    incomplete: TeachingTodayIncompleteItem[];
    assignmentWork: AssignmentTeachingTodayItem[];
    nextAction: TeachingTodayAction | null;
    afterTeaching: {
        pendingAssessmentReviewCount: number;
        pendingAssessments: PendingAssessmentReviewWork[];
        assignmentWork: AssignmentTeachingTodayItem[];
        learnerAttentionCount?: number;
    };
    teachingLoad: TeachingAssignment[];
    historicalAssignmentsAvailable: boolean;
    historicalAssignmentCount: number;
}

export interface TeachingTodayEligibility {
    createNewWorkAllowed: boolean;
    createNewWorkReason: string | null;
    initiatePreparedWorkAllowed: boolean;
    initiatePreparedWorkReason: string | null;
    reconcileExistingWorkAllowed: boolean;
    reconcileExistingWorkReason: string | null;
    readHistoricalWorkAllowed: boolean;
}

export interface TeachingAcademicContext {
    key: string;
    curriculumId: number | null;
    curriculumName: string | null;
    academicYearId: number;
    academicYearName: string;
    termId: number | null;
    termName: string | null;
    termStartDate: string | null;
    termEndDate: string | null;
    currentWeek: number | null;
    termStatus: string;
    isFrozen: boolean;
    isCalendarSetupComplete: boolean;
    todayMode: AcademicTodayMode;
    teacherAssignmentCount: number;
    hasTeacherAssignments: boolean;
}

export interface UseTeachingTodayResult {
    context: TeachingTodayContext;
    loading: boolean;
    error: string | null;
    lastRefresh: Date;
    refresh: () => Promise<void>;
}

function getDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function dateKeyToTime(value: string): number | null {
    const timestamp = new Date(`${value}T00:00:00`).getTime();
    return Number.isNaN(timestamp) ? null : timestamp;
}

function isDateWithinRange(dateKey: string, startDate: string, endDate: string): boolean {
    return dateKey >= startDate && dateKey <= endDate;
}

function computeCurrentWeek(term: AcademicTermContextSummary | Term | null, todayKey: string): number | null {
    if (!term) return null;

    const today = dateKeyToTime(todayKey);
    const termStart = dateKeyToTime(term.start_date);

    if (today === null || termStart === null) return null;

    const rawWeek = Math.floor((today - termStart) / (7 * 24 * 60 * 60 * 1000)) + 1;
    if (rawWeek < 1) return null;

    return rawWeek;
}

function computeCurrentWeekFromDates(
    startDate: string | null,
    endDate: string | null,
    todayKey: string
): number | null {
    if (!startDate || !endDate) return null;
    if (todayKey < startDate || todayKey > endDate) return null;
    const today = dateKeyToTime(todayKey);
    const termStart = dateKeyToTime(startDate);
    if (today === null || termStart === null) return null;
    const rawWeek = Math.floor((today - termStart) / (7 * 24 * 60 * 60 * 1000)) + 1;
    return rawWeek < 1 ? null : rawWeek;
}

function buildTeachingAcademicContexts(
    contexts: InstructorTeachingTodayDashboardResponse['academic_contexts'],
    todayKey: string
): TeachingAcademicContext[] {
    return contexts.map((context) => ({
            key: context.key,
            curriculumId: context.curriculum_id,
            curriculumName: context.curriculum_name,
            academicYearId: context.academic_year_id,
            academicYearName: context.academic_year_name,
            termId: context.term.id,
            termName: context.term.name,
            termStartDate: context.term.start_date,
            termEndDate: context.term.end_date,
            currentWeek: computeCurrentWeekFromDates(
                context.term.start_date,
                context.term.end_date,
                todayKey
            ),
            termStatus: context.term.status,
            isFrozen: context.term.is_frozen,
            isCalendarSetupComplete: context.term.is_calendar_setup_complete,
            todayMode: context.today_mode,
            teacherAssignmentCount: context.teacher_assignment_count,
            hasTeacherAssignments: context.has_teacher_assignments,
        })).sort((left, right) => (
        (left.curriculumName ?? '').localeCompare(right.curriculumName ?? '')
        || left.academicYearName.localeCompare(right.academicYearName)
        || (left.termName ?? '').localeCompare(right.termName ?? '')
        || left.academicYearId - right.academicYearId
    ));
}

function termFromSingleContext(
    contexts: TeachingAcademicContext[]
): AcademicTermContextSummary | null {
    if (contexts.length !== 1) {
        return null;
    }
    const context = contexts[0];
    if (!context.termId || !context.termName || !context.termStartDate || !context.termEndDate) {
        return null;
    }
    return {
        id: context.termId,
        name: context.termName,
        start_date: context.termStartDate,
        end_date: context.termEndDate,
    };
}

function isClosingEvent(event: AcademicTodayModeEvent): boolean {
    const text = event.title.toLowerCase();
    return /\b(closing|close of term|end of term|term closes|school closes)\b/.test(text);
}

function eventTypeMatches(
    events: AcademicTodayModeEvent[],
    types: TermCalendarEventType[]
): boolean {
    return events.some((event) => types.includes(event.event_type));
}

function deriveLearningDayState(
    setupStatus: AcademicSetupStatus | null,
    currentTerm: AcademicTermContextSummary | null,
    calendarEventsToday: AcademicTodayModeEvent[],
    todayMode: AcademicTodayMode | null,
    academicContextState: InstructorTeachingTodayDashboardResponse['academic_context_state'],
    lifecycleMode?: string | null
): LearningDayState {
    if ((setupStatus && !setupStatus.complete) || lifecycleMode === 'NO_ACADEMIC_SETUP') {
        return 'SETUP_BLOCKED';
    }

    if (academicContextState === 'MULTIPLE_APPLICABLE_CONTEXTS') {
        return 'MULTIPLE_CONTEXTS';
    }

    if (!currentTerm) {
        return 'NO_ACTIVE_TERM';
    }

    if (academicContextState === 'APPLICABLE_TERM_WITHOUT_ASSIGNMENT') {
        return 'NO_ASSIGNMENT_FOR_ACTIVE_TERM';
    }

    if (todayMode?.mode === 'MIDTERM_BREAK') {
        return 'MIDTERM_BREAK';
    }

    if (todayMode?.mode === 'MIDTERM_EXAM') {
        return 'EXAM_DAY';
    }

    if (todayMode?.mode === 'HOLIDAY') {
        return 'HOLIDAY';
    }

    if (todayMode?.mode === 'TERM_CLOSED') {
        return 'CLOSING_PERIOD';
    }

    if (todayMode?.mode === 'TERM_ENDED_GRACE') {
        return 'CLOSING_PERIOD';
    }

    if (eventTypeMatches(calendarEventsToday, ['PUBLIC_HOLIDAY'])) {
        return 'PUBLIC_HOLIDAY';
    }

    if (eventTypeMatches(calendarEventsToday, ['HOLIDAY'])) {
        return 'HOLIDAY';
    }

    if (eventTypeMatches(calendarEventsToday, ['MIDTERM_BREAK'])) {
        return 'MIDTERM_BREAK';
    }

    if (calendarEventsToday.some(isClosingEvent)) {
        return 'CLOSING_PERIOD';
    }

    if (eventTypeMatches(calendarEventsToday, [
        'ENTRY_EXAM',
        'MIDTERM_EXAM',
        'MAIN_EXAM',
        'EXIT_EXAM',
    ])) {
        return 'EXAM_DAY';
    }

    if (calendarEventsToday.length > 0) {
        return 'SCHOOL_EVENT';
    }

    return 'NORMAL_TEACHING_DAY';
}

function isSessionCompleted(session: Session): boolean {
    return session.status === 'COMPLETED' || session.schedule_state === 'COMPLETED';
}

function isSessionScheduled(session: Session): boolean {
    return session.status === 'SCHEDULED';
}

function isSessionCancelled(session: Session): boolean {
    return session.status === 'CANCELLED';
}

function isOverdueOpenSession(session: Session): boolean {
    return session.status === 'IN_PROGRESS'
        && (session.schedule_state === 'IN_PROGRESS_OVERDUE' || Boolean(session.needs_completion));
}

function isActiveSession(session: Session): boolean {
    return session.status === 'IN_PROGRESS' && !isOverdueOpenSession(session);
}

function isReadySession(session: Session): boolean {
    return isSessionScheduled(session)
        && (session.schedule_state === 'SCHEDULED_READY' || session.can_start_now);
}

function isOverdueScheduledSession(session: Session): boolean {
    return isSessionScheduled(session) && session.schedule_state === 'SCHEDULED_OVERDUE';
}

function isLockedSession(session: Session): boolean {
    return isSessionScheduled(session) && session.schedule_state === 'SCHEDULED_LOCKED';
}

function sessionSortValue(session: Session): number {
    const scheduledStart = session.scheduled_start_at
        ? new Date(session.scheduled_start_at).getTime()
        : Number.NaN;

    if (!Number.isNaN(scheduledStart)) {
        return scheduledStart;
    }

    const timestamp = new Date(`${session.session_date}T${session.start_time ?? '23:59:59'}`).getTime();
    return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
}

function sortSessions(sessions: Session[]): Session[] {
    return [...sessions].sort((left, right) => (
        sessionSortValue(left) - sessionSortValue(right)
        || left.subject_name.localeCompare(right.subject_name)
        || left.cohort_name.localeCompare(right.cohort_name)
    ));
}

function buildSessionGroups(sessions: Session[]): TeachingTodaySessionGroups {
    const ordered = sortSessions(sessions);

    return {
        overdueOpen: ordered.filter(isOverdueOpenSession),
        active: ordered.filter(isActiveSession),
        ready: ordered.filter(isReadySession),
        overdueScheduled: ordered.filter(isOverdueScheduledSession),
        upcoming: ordered.filter((session) => (
            isSessionScheduled(session)
            && !isReadySession(session)
            && !isOverdueScheduledSession(session)
            && !isLockedSession(session)
            && !isSessionCancelled(session)
        )),
        completed: ordered.filter(isSessionCompleted),
        locked: ordered.filter(isLockedSession),
    };
}

function getSessionLabel(session: Session): string {
    return `${session.subject_name} with ${session.cohort_name}`;
}

function getMissingWorkLabels(session: Session): string[] {
    const labels: string[] = [];
    const attendance = session.attendance_count;

    if (attendance.total > 0 && attendance.unmarked > 0) {
        labels.push(
            attendance.unmarked === attendance.total
                ? 'attendance missing'
                : `${attendance.unmarked} attendance mark${attendance.unmarked === 1 ? '' : 's'} missing`
        );
    }

    if (
        session.planned_outcomes.length > 0
        && session.taught_outcomes.length === 0
        && (session.status === 'IN_PROGRESS' || Boolean(session.needs_completion))
    ) {
        labels.push('taught outcomes not confirmed');
    }

    if (session.needs_completion || session.schedule_state === 'IN_PROGRESS_OVERDUE') {
        labels.push('lesson completion record incomplete');
    }

    if (session.schedule_state === 'SCHEDULED_OVERDUE') {
        labels.push('start, reschedule, or cancel decision needed');
    }

    return labels;
}

function mapReminderGroup(type: SessionLifecycleReminderType): TeachingTodayIncompleteGroup {
    switch (type) {
        case 'UNFINISHED_LESSON':
            return 'FORGOTTEN_PREVIOUS_DAY';
        case 'NEEDS_CLOSING':
            return 'NEEDS_COMPLETION';
        case 'OPEN_LESSON':
        default:
            return 'STILL_OPEN';
    }
}

function buildIncompleteItemFromReminder(
    reminder: SessionLifecycleReminder,
    eligibility: TeachingTodayEligibility
): TeachingTodayIncompleteItem {
    const { session } = reminder;
    const group = mapReminderGroup(reminder.type);
    const canContinueTeaching = eligibility.createNewWorkAllowed;
    const completeLabel = eligibility.reconcileExistingWorkAllowed ? 'Complete record' : 'Review record';
    const completeHref = eligibility.reconcileExistingWorkAllowed
        ? `/sessions/${session.id}?section=complete&notice=session-current-step`
        : `/sessions/${session.id}`;

    if (group === 'FORGOTTEN_PREVIOUS_DAY') {
        return {
            id: `reminder-${reminder.type}-${session.id}`,
            group,
            session,
            title: 'Forgotten from a previous day',
            detail: `${getSessionLabel(session)} is still open from ${session.session_date}.`,
            missing: getMissingWorkLabels(session),
            actionLabel: completeLabel,
            actionHref: completeHref,
            severity: 'danger',
        };
    }

    if (group === 'NEEDS_COMPLETION') {
        return {
            id: `reminder-${reminder.type}-${session.id}`,
            group,
            session,
            title: 'Needs completion',
            detail: `${getSessionLabel(session)} has passed the scheduled end and still needs closure.`,
            missing: getMissingWorkLabels(session),
            actionLabel: completeLabel,
            actionHref: completeHref,
            severity: 'warning',
        };
    }

    return {
        id: `reminder-${reminder.type}-${session.id}`,
        group,
        session,
        title: canContinueTeaching ? 'Still open' : 'Needs reconciliation',
        detail: canContinueTeaching
            ? `${getSessionLabel(session)} is in progress.`
            : `${getSessionLabel(session)} was already started and needs a permitted closure action.`,
        missing: getMissingWorkLabels(session),
        actionLabel: canContinueTeaching ? 'Continue lesson' : completeLabel,
        actionHref: canContinueTeaching ? `/sessions/${session.id}?notice=session-current-step` : completeHref,
        severity: 'info',
    };
}

function buildIncompleteItemFromSession(
    session: Session,
    eligibility: TeachingTodayEligibility
): TeachingTodayIncompleteItem | null {
    const completeLabel = eligibility.reconcileExistingWorkAllowed ? 'Complete record' : 'Review record';
    const completeHref = eligibility.reconcileExistingWorkAllowed
        ? `/sessions/${session.id}?section=complete&notice=session-current-step`
        : `/sessions/${session.id}`;

    if (isOverdueOpenSession(session)) {
        return {
            id: `session-open-overdue-${session.id}`,
            group: 'NEEDS_COMPLETION',
            session,
            title: 'Needs completion',
            detail: `${getSessionLabel(session)} has passed the scheduled end and is still open.`,
            missing: getMissingWorkLabels(session),
            actionLabel: completeLabel,
            actionHref: completeHref,
            severity: 'warning',
        };
    }

    if (isActiveSession(session)) {
        return {
            id: `session-open-${session.id}`,
            group: 'STILL_OPEN',
            session,
            title: eligibility.createNewWorkAllowed ? 'Still open' : 'Needs reconciliation',
            detail: eligibility.createNewWorkAllowed
                ? `${getSessionLabel(session)} is currently in progress.`
                : `${getSessionLabel(session)} was already started and needs a permitted closure action.`,
            missing: getMissingWorkLabels(session),
            actionLabel: eligibility.createNewWorkAllowed ? 'Continue lesson' : completeLabel,
            actionHref: eligibility.createNewWorkAllowed ? `/sessions/${session.id}?notice=session-current-step` : completeHref,
            severity: 'info',
        };
    }

    if (isOverdueScheduledSession(session)) {
        return {
            id: `session-scheduled-overdue-${session.id}`,
            group: 'NEEDS_ATTENTION_BEFORE_END',
            session,
            title: 'Needs attention before today ends',
            detail: eligibility.createNewWorkAllowed
                ? `${getSessionLabel(session)} was scheduled earlier but has not started.`
                : `${getSessionLabel(session)} was scheduled but never started before the term boundary.`,
            missing: getMissingWorkLabels(session),
            actionLabel: eligibility.reconcileExistingWorkAllowed ? 'Resolve scheduled record' : 'Review record',
            actionHref: `/sessions/${session.id}`,
            severity: 'warning',
        };
    }

    return null;
}

function buildIncompleteItems(
    reminders: SessionLifecycleReminder[],
    todaySessions: Session[],
    eligibility: TeachingTodayEligibility
): TeachingTodayIncompleteItem[] {
    const seen = new Set<number>();
    const items: TeachingTodayIncompleteItem[] = [];

    reminders.forEach((reminder) => {
        seen.add(reminder.session.id);
        items.push(buildIncompleteItemFromReminder(reminder, eligibility));
    });

    todaySessions.forEach((session) => {
        if (seen.has(session.id)) return;

        const item = buildIncompleteItemFromSession(session, eligibility);
        if (item) {
            items.push(item);
        }
    });

    const groupPriority: Record<TeachingTodayIncompleteGroup, number> = {
        STILL_OPEN: 0,
        NEEDS_COMPLETION: 1,
        FORGOTTEN_PREVIOUS_DAY: 2,
        NEEDS_ATTENTION_BEFORE_END: 3,
    };

    return items.sort((left, right) => (
        groupPriority[left.group] - groupPriority[right.group]
        || sessionSortValue(left.session) - sessionSortValue(right.session)
    ));
}

function hasMissingLessonPlan(session: Session): boolean {
    return isSessionScheduled(session) && !session.lesson_plan_id;
}

function hasUnreviewedLessonPlan(session: Session): boolean {
    const status = session.lesson_plan_status?.trim().toUpperCase();
    return isSessionScheduled(session)
        && Boolean(session.lesson_plan_id)
        && (status === 'DRAFT' || status === 'GENERATED');
}

function buildAssignmentAction(item: AssignmentTeachingTodayItem): TeachingTodayAction {
    const action = buildAssignmentTeachingActionItem(item);
    const secondaryAction = action.secondaryActions[0] ?? null;

    return {
        key: action.id,
        title: action.title,
        description: action.description,
        primaryLabel: action.primaryLabel,
        primaryHref: action.primaryHref,
        secondaryLabel: secondaryAction?.label,
        secondaryHref: secondaryAction?.href,
        tone: action.urgency,
        disabledReason: item.blocking_items[0] ?? null,
        assignmentWork: item,
    };
}

function buildNextAction(args: {
    groups: TeachingTodaySessionGroups;
    timeline: Session[];
    incomplete: TeachingTodayIncompleteItem[];
    assignmentWork: AssignmentTeachingTodayItem[];
    learningDayState: LearningDayState;
    normalTeachingExpected: boolean;
    pendingAssessmentReviewCount: number;
    teachingLoad: TeachingAssignment[];
    eligibility: TeachingTodayEligibility;
}): TeachingTodayAction | null {
    const {
        groups,
        timeline,
        incomplete,
        assignmentWork,
        learningDayState,
        normalTeachingExpected,
        pendingAssessmentReviewCount,
        teachingLoad,
        eligibility,
    } = args;

    const overdueOpen = groups.overdueOpen[0];
    if (overdueOpen) {
        return {
            key: 'end-overdue-open-lesson',
            title: eligibility.createNewWorkAllowed ? 'Finish the open lesson' : 'Complete the open lesson record',
            description: eligibility.createNewWorkAllowed
                ? `${getSessionLabel(overdueOpen)} is still open after its scheduled end. Close the record before the day moves on.`
                : `${getSessionLabel(overdueOpen)} was already started. New teaching is paused, but the existing record may be reconciled while policy allows it.`,
            primaryLabel: eligibility.reconcileExistingWorkAllowed ? 'Complete record' : 'Review record',
            primaryHref: `/sessions/${overdueOpen.id}?section=complete&notice=session-current-step`,
            secondaryLabel: eligibility.reconcileExistingWorkAllowed ? 'Review attendance' : undefined,
            secondaryHref: eligibility.reconcileExistingWorkAllowed ? `/sessions/${overdueOpen.id}?section=attendance&notice=session-current-step` : undefined,
            tone: 'danger',
            session: overdueOpen,
        };
    }

    const active = groups.active[0];
    if (active) {
        return {
            key: eligibility.createNewWorkAllowed ? 'continue-active-lesson' : 'reconcile-active-lesson',
            title: eligibility.createNewWorkAllowed ? 'Continue the lesson in progress' : 'Complete the started lesson record',
            description: eligibility.createNewWorkAllowed
                ? `${getSessionLabel(active)} is open now. Keep attendance and taught outcomes current before closing it.`
                : `${getSessionLabel(active)} was already started before the operational boundary. Complete only the permitted record reconciliation.`,
            primaryLabel: eligibility.createNewWorkAllowed ? 'Continue lesson' : 'Complete record',
            primaryHref: eligibility.createNewWorkAllowed ? `/sessions/${active.id}?notice=session-current-step` : `/sessions/${active.id}?section=complete&notice=session-current-step`,
            secondaryLabel: eligibility.reconcileExistingWorkAllowed ? 'Review attendance' : undefined,
            secondaryHref: eligibility.reconcileExistingWorkAllowed ? `/sessions/${active.id}?section=attendance&notice=session-current-step` : undefined,
            tone: 'warning',
            session: active,
        };
    }

    const activeAssignmentWork = sortAssignmentTeachingTodayItems(assignmentWork)
        .find((item) => item.next_action !== 'NONE');
    if (activeAssignmentWork) {
        return buildAssignmentAction(activeAssignmentWork);
    }

    const ready = groups.ready[0];
    if (ready) {
        if (!eligibility.createNewWorkAllowed) {
            return {
                key: 'resolve-ready-scheduled-record',
                title: 'Resolve the scheduled lesson record',
                description: `${getSessionLabel(ready)} was scheduled but cannot be started after the operational term boundary. ${eligibility.createNewWorkReason ?? ''}`.trim(),
                primaryLabel: eligibility.reconcileExistingWorkAllowed ? 'Resolve scheduled record' : 'Review record',
                primaryHref: `/sessions/${ready.id}`,
                tone: 'warning',
                disabledReason: eligibility.createNewWorkReason,
                session: ready,
            };
        }
        return {
            key: 'start-ready-lesson',
            title: ready.session_type === 'EXAM' || learningDayState === 'EXAM_DAY'
                ? 'Open the exam session'
                : 'Start the next lesson',
            description: `${getSessionLabel(ready)} is ready${ready.venue ? ` in ${ready.venue}` : ''}.`,
            primaryLabel: 'Start lesson',
            primaryHref: `/sessions/${ready.id}`,
            secondaryLabel: ready.lesson_plan_id ? 'Review lesson plan' : 'Prepare lesson',
            secondaryHref: ready.lesson_plan_id ? `/lesson-plans/${ready.lesson_plan_id}` : '/lesson-plans/new',
            tone: 'success',
            session: ready,
        };
    }

    const overdueScheduled = groups.overdueScheduled[0];
    if (overdueScheduled) {
        return {
            key: 'open-overdue-scheduled-lesson',
            title: 'Decide on the missed start',
            description: eligibility.createNewWorkAllowed
                ? `${getSessionLabel(overdueScheduled)} was scheduled earlier today but has not started. Start it, reschedule it, or cancel it from the lesson record.`
                : `${getSessionLabel(overdueScheduled)} was scheduled but never started before the term boundary. Use only an existing cancel/not-taught resolution if available.`,
            primaryLabel: eligibility.createNewWorkAllowed ? 'Open lesson' : 'Resolve scheduled record',
            primaryHref: `/sessions/${overdueScheduled.id}`,
            secondaryLabel: eligibility.createNewWorkAllowed ? "Open today's sessions" : undefined,
            secondaryHref: eligibility.createNewWorkAllowed ? '/sessions/today' : undefined,
            tone: 'warning',
            disabledReason: eligibility.createNewWorkAllowed ? null : eligibility.createNewWorkReason,
            session: overdueScheduled,
        };
    }

    const scheduledForPlanning = timeline.filter((session) => (
        isSessionScheduled(session)
        && !isOverdueScheduledSession(session)
        && !isSessionCancelled(session)
    ));

    const missingPlan = scheduledForPlanning.find(hasMissingLessonPlan);
    if (missingPlan && normalTeachingExpected && eligibility.createNewWorkAllowed) {
        return {
            key: 'prepare-missing-plan',
            title: 'Prepare a lesson before it starts',
            description: `${getSessionLabel(missingPlan)} does not have a linked lesson plan yet.`,
            primaryLabel: 'Prepare lesson',
            primaryHref: '/lesson-plans/new',
            secondaryLabel: 'Open lesson',
            secondaryHref: `/sessions/${missingPlan.id}`,
            tone: 'info',
            session: missingPlan,
        };
    }

    const unreviewedPlan = scheduledForPlanning.find(hasUnreviewedLessonPlan);
    if (unreviewedPlan && normalTeachingExpected) {
        return {
            key: 'review-unreviewed-plan',
            title: 'Review the lesson plan',
            description: `${getSessionLabel(unreviewedPlan)} has a ${unreviewedPlan.lesson_plan_status?.toLowerCase() ?? 'draft'} plan that should be checked before teaching.`,
            primaryLabel: 'Review lesson plan',
            primaryHref: unreviewedPlan.lesson_plan_id ? `/lesson-plans/${unreviewedPlan.lesson_plan_id}` : '/lesson-plans',
            secondaryLabel: 'Open lesson',
            secondaryHref: `/sessions/${unreviewedPlan.id}`,
            tone: 'info',
            session: unreviewedPlan,
        };
    }

    if (timeline.length === 0 && incomplete.length > 0) {
        return {
            key: 'clear-incomplete-work',
            title: 'Clear unfinished teaching records',
            description: 'No lesson is scheduled for today, but there is unfinished work from lessons that still need attention.',
            primaryLabel: 'Open incomplete work',
            primaryHref: incomplete[0].actionHref,
            tone: 'warning',
            session: incomplete[0].session,
        };
    }

    if (learningDayState === 'EXAM_DAY' && pendingAssessmentReviewCount > 0) {
        return {
            key: 'exam-day-records',
            title: 'Handle exam-day records when ready',
            description: `${pendingAssessmentReviewCount} assessment record${pendingAssessmentReviewCount === 1 ? '' : 's'} need review. Keep this secondary until exam duties are done.`,
            primaryLabel: 'Open assessments',
            primaryHref: '/assessments?status=pending',
            secondaryLabel: timeline.length > 0 ? "Open today's sessions" : undefined,
            secondaryHref: timeline.length > 0 ? '/sessions/today' : undefined,
            tone: 'info',
        };
    }

    if (timeline.length > 0) {
        return {
            key: 'open-today-sessions',
            title: normalTeachingExpected ? "Follow today's timeline" : 'Check the sessions listed for today',
            description: normalTeachingExpected
                ? "Nothing urgent is blocking the day. Use the timeline below to move through today's lessons."
                : 'The school calendar changes the normal teaching flow today. Check any sessions that are still listed.',
            primaryLabel: "Open today's sessions",
            primaryHref: '/sessions/today',
            secondaryLabel: teachingLoad.length > 0 || !eligibility.createNewWorkAllowed ? 'View classes' : 'Prepare lesson',
            secondaryHref: teachingLoad.length > 0 || !eligibility.createNewWorkAllowed ? '/academic/cohorts' : '/lesson-plans/new',
            tone: 'success',
        };
    }

    if (!normalTeachingExpected) {
        return null;
    }

    if (teachingLoad.length === 0) {
        return null;
    }

    return null;
}

function isNormalTeachingExpected(learningDayState: LearningDayState): boolean {
    return learningDayState === 'NORMAL_TEACHING_DAY' || learningDayState === 'SCHOOL_EVENT' || learningDayState === 'CLOSING_PERIOD';
}

function deriveTeachingTodayEligibility(
    actions: AcademicTodayModeActionEligibility | undefined,
    todayMode: AcademicTodayMode | null
): TeachingTodayEligibility {
    return {
        createNewWorkAllowed: actions?.create_new_work.allowed ?? todayMode?.allows_new_teaching ?? true,
        createNewWorkReason: actions?.create_new_work.reason ?? (todayMode?.allows_new_teaching === false ? todayMode.message : null),
        initiatePreparedWorkAllowed: actions?.initiate_prepared_work.allowed ?? todayMode?.allows_new_teaching ?? true,
        initiatePreparedWorkReason: actions?.initiate_prepared_work.reason ?? (todayMode?.allows_new_teaching === false ? todayMode.message : null),
        reconcileExistingWorkAllowed: actions?.reconcile_existing_work.allowed ?? todayMode?.allows_cleanup ?? true,
        reconcileExistingWorkReason: actions?.reconcile_existing_work.reason ?? (todayMode?.allows_cleanup === false ? todayMode.message : null),
        readHistoricalWorkAllowed: actions?.read_historical_work.allowed ?? true,
    };
}

export function useTeachingToday(): UseTeachingTodayResult {
    const [clock, setClock] = useState(() => new Date());
    const [lastRefresh, setLastRefresh] = useState(() => new Date());
    const { activeOperatingContext } = useAuth();
    const dashboardQuery = useInstructorTeachingTodayDashboard({
        enabled: activeOperatingContext === 'MY_TEACHING',
    });
    const dashboard = dashboardQuery.data;
    const teachingLoadData = dashboard?.teaching_load;
    const todayModeData = dashboard?.today_mode;
    const academicContextState = dashboard?.academic_context_state ?? 'NO_APPLICABLE_TERM';
    const todaySessions = useMemo(() => dashboard?.sessions ?? [], [dashboard?.sessions]);
    const reminders = useMemo(
        () => dashboard?.session_reminders ?? [],
        [dashboard?.session_reminders],
    );
    const todayKey = useMemo(() => getDateKey(clock), [clock]);
    const teachingLoad = useMemo(
        () => teachingLoadData?.assignments ?? [],
        [teachingLoadData?.assignments]
    );
    const academicContexts = useMemo(
        () => buildTeachingAcademicContexts(dashboard?.academic_contexts ?? [], todayKey),
        [dashboard?.academic_contexts, todayKey]
    );
    const currentTerm = useMemo<AcademicTermContextSummary | null>(
        () => termFromSingleContext(academicContexts),
        [academicContexts]
    );
    const reviewSummary = dashboard?.assessment_review ?? null;
    const assignmentWorkItems = useMemo(
        () => dashboard?.assignment_work ?? [],
        [dashboard?.assignment_work],
    );

    const todayMode = todayModeData ?? null;
    const actionEligibility = useMemo(
        () => deriveTeachingTodayEligibility(dashboard?.action_eligibility, todayMode),
        [dashboard?.action_eligibility, todayMode]
    );
    const calendarEventsToday = useMemo<AcademicTodayModeEvent[]>(() => (
        academicContexts.flatMap((context) => {
            const event = context.todayMode.event;
            return event && isDateWithinRange(todayKey, event.start_date, event.end_date)
                ? [event]
                : [];
        })
    ), [academicContexts, todayKey]);
    const currentWeek = useMemo(
        () => computeCurrentWeek(currentTerm, todayKey),
        [currentTerm, todayKey]
    );
    const learningDayState = useMemo(
        () => deriveLearningDayState(
            null,
            currentTerm,
            calendarEventsToday,
            todayMode,
            academicContextState,
            null,
        ),
        [academicContextState, calendarEventsToday, currentTerm, todayMode]
    );
    const normalTeachingExpected = useMemo(
        () => isNormalTeachingExpected(learningDayState) && actionEligibility.createNewWorkAllowed,
        [actionEligibility.createNewWorkAllowed, learningDayState]
    );
    const timeline = useMemo(
        () => sortSessions(todaySessions),
        [todaySessions]
    );
    const sessionGroups = useMemo(
        () => buildSessionGroups(todaySessions),
        [todaySessions]
    );
    const incomplete = useMemo(
        () => buildIncompleteItems(reminders, todaySessions, actionEligibility),
        [actionEligibility, reminders, todaySessions]
    );
    const assignmentWork = useMemo(
        () => sortAssignmentTeachingTodayItems(assignmentWorkItems),
        [assignmentWorkItems]
    );
    const pendingAssessments = useMemo<PendingAssessmentReviewWork[]>(
        () => reviewSummary?.pending_assessments ?? [],
        [reviewSummary?.pending_assessments]
    );
    const pendingAssessmentReviewCount = reviewSummary?.pending_review_count ?? 0;
    const nextAction = useMemo(
        () => buildNextAction({
            groups: sessionGroups,
            timeline,
            incomplete,
            assignmentWork,
            learningDayState,
            normalTeachingExpected,
            pendingAssessmentReviewCount,
            teachingLoad,
            eligibility: actionEligibility,
        }),
        [
            actionEligibility,
            incomplete,
            assignmentWork,
            learningDayState,
            normalTeachingExpected,
            pendingAssessmentReviewCount,
            sessionGroups,
            teachingLoad,
            timeline,
        ]
    );

    const refresh = useCallback(async () => {
        await dashboardQuery.refetch();
        const nextRefresh = new Date();
        setClock(nextRefresh);
        setLastRefresh(nextRefresh);
    }, [dashboardQuery]);

    useEffect(() => {
        if (!dashboard?.generated_at) return;
        const generatedAt = new Date(dashboard.generated_at);
        if (!Number.isNaN(generatedAt.getTime())) {
            setLastRefresh(generatedAt);
            setClock(new Date());
        }
    }, [dashboard?.generated_at]);

    const loading = dashboardQuery.isLoading;
    const error = dashboardQuery.error?.message ?? null;

    return {
        context: {
            todayKey,
            academicContexts,
            academicContextState,
            currentTerm,
            currentWeek,
            setupStatus: null,
            calendarEventsToday,
            calendarAffectsLearning: calendarEventsToday.some((event) => event.affects_learning),
            todayMode,
            actionEligibility,
            normalTeachingExpected,
            learningDayState,
            sessions: sessionGroups,
            timeline,
            incomplete,
            assignmentWork,
            nextAction,
            afterTeaching: {
                pendingAssessmentReviewCount,
                pendingAssessments,
                assignmentWork,
            },
            teachingLoad,
            historicalAssignmentsAvailable: dashboard?.historical_assignments_available ?? false,
            historicalAssignmentCount: dashboard?.historical_assignment_count ?? 0,
        },
        loading,
        error,
        lastRefresh,
        refresh,
    };
}
