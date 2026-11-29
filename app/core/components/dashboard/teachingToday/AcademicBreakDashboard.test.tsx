import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { AcademicBreakDashboard } from './AcademicBreakDashboard';
import type { TeachingTodayContext } from '@/app/core/hooks/useTeachingToday';
import type { Session } from '@/app/core/types/session';
import { AssessmentScoreStatus } from '@/app/core/types/assessment';
import type { AssignmentTeachingTodayItem } from '@/app/core/types/assignments';

vi.mock('@/app/context/AuthContext', () => ({
    useAuth: () => ({
        user: { id: 23, first_name: 'Teacher', is_superadmin: false },
    }),
}));

function buildSession(overrides: Partial<Session> = {}): Session {
    return {
        linked_cohorts: [],
        id: 10,
        subject_source: 'kernel',
        session_subject_id: 4,
        cambridge_cohort_subject_id: null,
        offering_id: null,
        cohort_subject: 4,
        cohort_id: 2,
        cohort_name: 'Grade 10 East',
        cohort_level: 'Grade 10',
        subject_id: 7,
        subject_name: 'Computer Studies',
        subject_code: 'CS',
        curriculum_type: 'CBE',
        curriculum_name: 'CBC',
        is_current_year: true,
        academic_year_id: 1,
        term: 3,
        term_name: 'Term 2',
        session_type: 'LESSON',
        session_type_display: 'Lesson',
        session_date: '2026-02-12',
        start_time: '09:00:00',
        end_time: '09:40:00',
        title: 'Secondary Storage',
        status: 'SCHEDULED',
        description: '',
        venue: 'Lab',
        created_by: '1',
        created_by_id: 1,
        created_by_name: 'Teacher One',
        created_by_email: 'teacher@example.com',
        lesson_plan_id: 12,
        lesson_plan_title: 'Secondary Storage',
        lesson_plan_status: 'REVIEWED',
        planned_outcomes: [],
        taught_outcomes: [],
        is_unplanned: false,
        schedule_state: 'SCHEDULED_PAUSED',
        is_overdue: false,
        scheduled_start_at: '2026-02-12T09:00:00+03:00',
        scheduled_end_at: '2026-02-12T09:40:00+03:00',
        can_start_now: false,
        can_reschedule: true,
        needs_completion: false,
        start_available_at: '2026-02-12T08:55:00+03:00',
        start_available_date: '2026-02-12',
        start_available_time: '08:55:00',
        attendance_count: {
            total: 30,
            present: 0,
            absent: 0,
            late: 0,
            excused: 0,
            sick: 0,
            unmarked: 30,
        },
        created_at: '2026-02-01T08:00:00Z',
        ...overrides,
    };
}

function buildAssignmentWork(overrides: Partial<AssignmentTeachingTodayItem> = {}): AssignmentTeachingTodayItem {
    return {
        assignment_id: 44,
        title: 'Database design task',
        cohort: { id: 2, name: 'Grade 10 East' },
        subject: { id: 7, name: 'Computer Studies' },
        lesson_plan: null,
        source: 'manual_assignment',
        lifecycle_stage: 'REVIEWING',
        teacher_stage_label: 'Review',
        next_action: 'REVIEW_WORK',
        next_action_label: 'Review learner work',
        next_action_href: '/academic/cohorts/2/assignments/44?workflow=review',
        due_at: null,
        starts_at: null,
        urgency: 'normal',
        reminder_type: 'ASSIGNMENT_PENDING_REVIEW',
        counts: {
            recipients: 4,
            submissions: 4,
            pending_reviews: 2,
            missing: 0,
            evidence_pending: 0,
        },
        requires_attachments: false,
        has_cbc_outcomes: false,
        evidence_blocked: false,
        evidence_blocked_reason: '',
        ready_for_next_action: true,
        blocking_items: [],
        warnings: [],
        ...overrides,
    };
}

function buildContext(mode: 'MIDTERM_BREAK' | 'MIDTERM_EXAM'): TeachingTodayContext {
    const pausedSession = buildSession();
    return {
        todayKey: '2026-02-12',
        academicContextState: 'SINGLE_APPLICABLE_CONTEXT',
        academicContexts: [
            {
                key: '1:1:3',
                curriculumId: 1,
                curriculumName: 'CBC',
                academicYearId: 1,
                academicYearName: '2026',
                termId: 3,
                termName: 'Term 2',
                termStartDate: '2026-01-05',
                termEndDate: '2026-04-03',
                currentWeek: 6,
                termStatus: 'OPEN',
                isFrozen: false,
                isCalendarSetupComplete: false,
                todayMode: {
                    mode,
                    event: null,
                    message: '',
                    teaching_paused: true,
                    allows_cleanup: true,
                    allows_new_teaching: false,
                    resumes_on: '2026-02-15',
                },
                teacherAssignmentCount: 1,
                hasTeacherAssignments: true,
            },
        ],
        currentTerm: {
            id: 3,
            academic_year: 1,
            academic_year_name: '2026',
            name: 'Term 2',
            sequence: 2,
            start_date: '2026-01-05',
            end_date: '2026-04-03',
            status: 'OPEN',
            is_frozen: false,
            calendar_setup_completed_at: null,
            calendar_setup_completed_by: null,
            calendar_setup_completed_by_name: '',
            is_calendar_setup_complete: false,
            configuration_state: 'SETUP_OPEN',
            configuration_actions: {
                can_edit_term: true,
                can_delete_term: false,
                can_add_calendar_event: true,
                can_edit_calendar_event: true,
                can_delete_calendar_event: true,
                can_complete_setup: true,
                can_reopen_setup: false,
            },
            configuration_locked_reason: null,
            deletion: { eligible: true, code: null, reason: null, removes: [], blockers: [] },
            week_count: 13,
            created_at: '2026-01-01T00:00:00Z',
        },
        currentWeek: 6,
        setupStatus: null,
        calendarEventsToday: [],
        calendarAffectsLearning: true,
        todayMode: {
            mode,
            event: {
                id: 5,
                title: mode === 'MIDTERM_BREAK' ? 'Midterm Break' : 'Midterm Exams',
                event_type: mode,
                start_date: '2026-02-10',
                end_date: '2026-02-14',
                affects_learning: true,
            },
            message: '',
            teaching_paused: true,
            allows_cleanup: true,
            allows_new_teaching: false,
            resumes_on: '2026-02-15',
            daily_message: 'Take the pause. Scholaroscope will keep the term picture ready for you.',
            is_last_day: false,
        },
        actionEligibility: {
            createNewWorkAllowed: false,
            createNewWorkReason: 'New teaching is paused.',
            initiatePreparedWorkAllowed: false,
            initiatePreparedWorkReason: 'New teaching is paused.',
            reconcileExistingWorkAllowed: true,
            reconcileExistingWorkReason: null,
            readHistoricalWorkAllowed: true,
        },
        normalTeachingExpected: false,
        learningDayState: mode === 'MIDTERM_BREAK' ? 'MIDTERM_BREAK' : 'EXAM_DAY',
        sessions: {
            overdueOpen: [],
            active: [],
            ready: [],
            overdueScheduled: [],
            upcoming: [pausedSession],
            completed: [],
            locked: [],
        },
        timeline: [pausedSession],
        incomplete: [
            {
                id: 'cleanup-1',
                group: 'NEEDS_COMPLETION',
                session: buildSession({ id: 11, status: 'IN_PROGRESS', schedule_state: 'IN_PROGRESS' }),
                title: 'Needs completion',
                detail: 'Record can be completed.',
                missing: [],
                actionLabel: 'Finish lesson record',
                actionHref: '/sessions/11',
                severity: 'warning',
            },
        ],
        assignmentWork: [],
        nextAction: null,
        afterTeaching: {
            pendingAssessmentReviewCount: 3,
            assignmentWork: [buildAssignmentWork()],
            pendingAssessments: [
                {
                    assessment_id: 41,
                    assessment_name: 'Computer Studies CAT',
                    cohort_subject_id: 4,
                    cohort_name: 'Grade 10 East',
                    subject_name: 'Computer Studies',
                    assessment_date: '2026-02-10',
                    status: AssessmentScoreStatus.PENDING_REVIEW,
                    pending_learner_count: 3,
                },
            ],
        },
        teachingLoad: [
            {
                cohort_subject_id: 4,
                cohort_id: 2,
                cohort_name: 'Grade 10 East',
                subject_id: 7,
                subject_name: 'Computer Studies',
                level: 'Grade 10',
                academic_year: '2026',
                is_current_year: true,
                curriculum_type: 'CBE',
                covered: 4,
                total: 8,
                start_date: '2026-01-05',
                percentage: 50,
            },
        ],
        historicalAssignmentsAvailable: false,
        historicalAssignmentCount: 0,
    };
}

function renderDashboard(mode: 'MIDTERM_BREAK' | 'MIDTERM_EXAM') {
    return renderToStaticMarkup(
        createElement(AcademicBreakDashboard, {
            context: buildContext(mode),
            lastRefresh: new Date('2026-02-12T08:00:00Z'),
            onRefresh: () => undefined,
            variant: mode === 'MIDTERM_BREAK' ? 'break' : 'exam',
        })
    );
}

describe('AcademicBreakDashboard', () => {
    it('uses teacher-facing midterm break copy and avoids system labels', () => {
        const html = renderDashboard('MIDTERM_BREAK');

        expect(html).toContain('Midterm Break');
        expect(html).toContain('Take the pause. Scholaroscope will keep the term picture ready for you.');
        expect(html).toContain('No normal classes are expected today.');
        expect(html).toContain('This lesson record can be finished when you are ready.');
        expect(html).toContain('A few things Scholaroscope noticed');
        expect(html).toContain('After the break');
        expect(html).not.toContain('Soft review mode');
        expect(html).not.toContain('Teaching paused');
        expect(html).not.toContain('Cleanup available');
        expect(html).not.toContain('gentle reminder');
        expect(html).not.toContain('Start lesson');
        expect(html).not.toContain('Take attendance');
        expect(html).not.toContain('You are behind');
        expect(html).not.toContain('failed');
        expect(html).not.toContain('inactive');
    });

    it('routes pending lesson reflection actions to the filtered cleanup sessions view', () => {
        const html = renderDashboard('MIDTERM_BREAK');

        expect(html).toContain('/sessions?filter=pending_cleanup');
        expect(html).toContain('status=needs_completion');
        expect(html).toContain('ids=11');
        expect(html).toContain('cohort_subject=4');
        expect(html).toContain('source=midterm');
        expect(html).toContain('returnTo=%2Fdashboard%2Finstructor%3Fmode%3Dmidterm');
    });

    it('preserves return state on individual pending lesson links', () => {
        const html = renderDashboard('MIDTERM_BREAK');

        expect(html).toContain('/sessions/11?source=midterm&amp;returnTo=%2Fdashboard%2Finstructor%3Fmode%3Dmidterm');
    });

    it('routes assignment review to the cohort subject assignment workspace', () => {
        const html = renderDashboard('MIDTERM_BREAK');

        expect(html).toContain('/academic/cohorts/2/assignments/44?workflow=review');
        expect(html).toContain('Review assignments');
        expect(html).toContain('returnTo=%2Fdashboard%2Finstructor%3Fmode%3Dmidterm');
    });

    it('renders real context-derived intelligence cards with specific report routes', () => {
        const html = renderDashboard('MIDTERM_BREAK');

        expect(html).toContain('Computer Studies CAT has learner records pending.');
        expect(html).toContain('/assessments/41?focus=score-entry&amp;source=midterm');
        expect(html).toContain('Open assessment records');
        expect(html).toContain('/reports/intelligence?source=midterm');
    });

    it('routes teacher reports to the current teacher progress context', () => {
        const html = renderDashboard('MIDTERM_BREAK');

        expect(html).toContain('/admin/instructors/23/progress?source=midterm');
        expect(html).not.toContain('/reports/instructor?source=midterm');
    });

    it('renders last day readiness mode', () => {
        const context = buildContext('MIDTERM_BREAK');
        if (context.todayMode) {
            context.todayMode.is_last_day = true;
        }

        const html = renderToStaticMarkup(
            createElement(AcademicBreakDashboard, {
                context,
                lastRefresh: new Date('2026-02-14T08:00:00Z'),
                onRefresh: () => undefined,
                variant: 'break',
            })
        );

        expect(html).toContain('Learning resumes soon');
        expect(html).toContain('Check after-break plan');
        expect(html).toContain('Finish pending records');
    });

    it('suppresses operational sections when no pending break work exists while keeping the lifecycle banner', () => {
        const context = buildContext('MIDTERM_BREAK');
        context.incomplete = [];
        context.afterTeaching.pendingAssessmentReviewCount = 0;
        context.afterTeaching.pendingAssessments = [];
        context.afterTeaching.assignmentWork = [];
        context.teachingLoad = [];

        const html = renderToStaticMarkup(
            createElement(AcademicBreakDashboard, {
                context,
                lastRefresh: new Date('2026-02-12T08:00:00Z'),
                onRefresh: () => undefined,
                variant: 'break',
            })
        );

        expect(html).toContain('Midterm Break');
        expect(html).toContain('No normal classes are expected today.');
        expect(html).not.toContain('When you are ready');
        expect(html).not.toContain('Finish pending lesson reflections');
        expect(html).not.toContain('/sessions?filter=pending_cleanup');
        expect(html).not.toContain('Review assignments');
        expect(html).not.toContain('No assignments are waiting for review.');
        expect(html).not.toContain('Review assessments');
        expect(html).not.toContain('A few things Scholaroscope noticed');
        expect(html).not.toContain('Nothing urgent is waiting. Enjoy the break.');
    });

    it('emphasizes assessment and reporting during midterm exam mode', () => {
        const html = renderDashboard('MIDTERM_EXAM');

        expect(html).toContain('Midterm Exams');
        expect(html).toContain('Assessment and reporting work is ready when you need it.');
        expect(html).toContain('Record assessment marks');
    });

    it('omits individual break actions when their backing datasets are absent', () => {
        const context = buildContext('MIDTERM_BREAK');
        context.incomplete = [];
        context.afterTeaching.pendingAssessments = [];
        context.afterTeaching.pendingAssessmentReviewCount = 0;
        context.afterTeaching.assignmentWork = [buildAssignmentWork()];

        const html = renderToStaticMarkup(
            createElement(AcademicBreakDashboard, {
                context,
                lastRefresh: new Date('2026-02-12T08:00:00Z'),
                onRefresh: () => undefined,
                variant: 'break',
            })
        );

        expect(html).toContain('When you are ready');
        expect(html).toContain('Review assignments');
        expect(html).toContain('/academic/cohorts/2/assignments/44?workflow=review');
        expect(html).not.toContain('Finish pending lesson reflections');
        expect(html).not.toContain('Review assessments');
        expect(html).not.toContain('No assignments are waiting for review.');
    });
});
