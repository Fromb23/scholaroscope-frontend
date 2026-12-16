import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { TeachingTodaySections, partitionTeachingRows, previewWithRecommendation, sessionRowCopy } from './TeachingTodaySections';
import { buildTeachingActionQueue } from '@/app/core/lib/teachingActionQueue';
import type { Session } from '@/app/core/types/session';
vi.mock('next/link', () => ({ default: 'a' }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const session = (id: number, extra: Partial<Session> = {}) => ({ id, start_time: '09:00', status: 'SCHEDULED', schedule_state: 'SCHEDULED_OVERDUE', subject_name: 'Science', cohort_name: 'Class A', session_date: '2026-12-11', created_at: '2026-12-11', title: 'Lesson', ...extra } as Session);
describe('calm teaching composition', () => {
    it('owns each session once and excludes Today from earlier work', () => {
        const today = session(1); const earlier = session(2, { status: 'IN_PROGRESS' });
        const queue = buildTeachingActionQueue({ sessions: [today], sessionReminders: [{ session: today, type: 'NEEDS_CLOSING', label: '', severity: 'warning' }, { session: earlier, type: 'NEEDS_CLOSING', label: '', severity: 'warning' }] });
        const rows = partitionTeachingRows([today, today], queue);
        expect(rows.today.map(row => row.id)).toEqual([1]);
        expect(rows.earlier.map(row => row.session?.id)).toEqual([2]);
    });
    it('keeps the recommendation visible without disturbing time ordering', () => {
        expect(previewWithRecommendation([1,2,3,4,5,6], item => item === 6)).toEqual([1,2,3,6]);
    });
    it('uses overdue copy even if a stale can-start flag is present', () => {
        expect(sessionRowCopy(session(1, { can_start_now: true }))).toMatchObject({ status: 'Not started', reason: 'Start time has passed', label: 'Open lesson' });
        expect(sessionRowCopy(session(1, { status: 'COMPLETED' })).label).toBe('View record');
    });
    it('does not expose advancement without projected authority', () => {
        const lesson = session(1, { schedule_state: 'SCHEDULED_READY' });
        const queue = buildTeachingActionQueue({ sessions: [lesson] });
        expect(sessionRowCopy(lesson, queue.primaryAction ?? undefined).label).toBe('Open lesson');
    });
    it('expands a busy day and retains attendance/support units independently', async () => {
        const sessions = Array.from({ length: 6 }, (_, index) => session(index + 1));
        const props = { sessions, queue: buildTeachingActionQueue({ sessions }), attendance: [], attendanceCount: 3, attendanceError: null, error: null, supportCount: 3, supportGroups: [] };
        let renderer!: ReturnType<typeof create>;
        await act(async () => { renderer = create(createElement(TeachingTodaySections, props)); });
        expect(renderer.root.findAllByType('a').filter(link => /^\/sessions\/\d/.test(link.props.href))).toHaveLength(4);
        const button = renderer.root.findAllByType('button').find(button => button.children.join('').includes('View all'))!;
        await act(async () => button.props.onClick());
        expect(renderer.root.findAllByType('a').filter(link => /^\/sessions\/\d/.test(link.props.href))).toHaveLength(6);
        expect(JSON.stringify(renderer.toJSON())).toContain('3 learners');
        expect(JSON.stringify(renderer.toJSON())).not.toContain('6 learners');
        await act(async () => renderer.unmount());
    });
    it('preserves selection on refresh, resets on workspace change, and distinguishes failure', async () => {
        const props = { sessions: [], queue: buildTeachingActionQueue({}), attendance: [], attendanceCount: 0, attendanceError: null, error: null, supportCount: 0, supportGroups: [] };
        let renderer!: ReturnType<typeof create>;
        await act(async () => { renderer = create(createElement(TeachingTodaySections, { ...props, key: 'org1' })); });
        await act(async () => { renderer.root.findAllByProps({ role: 'tab' })[2].props.onClick(); });
        await act(async () => { renderer.update(createElement(TeachingTodaySections, { ...props, key: 'org1', attendanceError: 'offline' })); });
        expect(renderer.root.findAllByProps({ role: 'tab' })[2].props['aria-selected']).toBe(true);
        expect(JSON.stringify(renderer.toJSON())).toContain('could not be refreshed');
        expect(JSON.stringify(renderer.toJSON())).not.toContain('No attendance flags');
        await act(async () => { renderer.update(createElement(TeachingTodaySections, { ...props, key: 'org2' })); });
        expect(renderer.root.findAllByProps({ role: 'tab' })[0].props['aria-selected']).toBe(true);
        await act(async () => renderer.unmount());
    });
});
