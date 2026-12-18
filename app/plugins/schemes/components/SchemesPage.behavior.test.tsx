import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, expect, it, vi } from 'vitest';
import type { SchemeOfWork } from '@/app/core/types/schemes';
import { SchemesPage } from './SchemesPage';
const state = vi.hoisted(() => ({ query: new URLSearchParams('scope=all'), schemes: [] as SchemeOfWork[], filters: {} as Record<string, unknown>, push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({useRouter: () => ({push: state.push, replace: state.replace}), useSearchParams: () => state.query}));
vi.mock('next/link', () => ({default: (props: object) => createElement('a', props)}));
vi.mock('@/app/core/pageIdentity/PageTitleProvider', () => ({useSemanticPageTitle: vi.fn()}));
vi.mock('@/app/context/AuthContext', () => ({useAuth: () => ({activeOrg: {id: 1}, user: {id: 1}, activeOperatingContext: 'MY_TEACHING', capabilities: {can_teach: true}})}));
vi.mock('@/app/core/hooks/useAcademicOptionScope', () => ({useAcademicOptionScope: () => 'browse'}));
vi.mock('@/app/core/hooks/useAcademic', () => ({useCurricula: () => ({curricula: []}), useSubjects: () => ({subjects: []}), useTerms: () => ({terms: [], loading: false})}));
vi.mock('@/app/core/hooks/useCohorts', () => ({useCohorts: () => ({cohorts: []})}));
vi.mock('@/app/core/hooks/useInstructors', () => ({useInstructors: () => ({instructors: []})}));
vi.mock('@/app/core/hooks/useInstructorCohortAccess', () => ({useInstructorCohortAccess: () => ({assignments: []})}));
vi.mock('@/app/core/hooks/useSchemes', () => ({useSchemes: (filters: Record<string, unknown>) => { state.filters = filters; return {schemes: state.schemes, loading: false, error: null}; }}));
vi.mock('./SchemeComplianceOverview', () => ({SchemeComplianceOverview: () => null}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => {state.schemes = []; state.query = new URLSearchParams('scope=all'); state.replace.mockClear();});
it('requests unused and archived server states across all permitted terms and preserves search', async () => {
 let view!: ReactTestRenderer;
 await act(async () => {view = create(createElement(SchemesPage));});
 const useSelect = () => view.root.findAllByType('select').find(row => row.props.value === state.filters.usage)!;
 expect(state.filters).toMatchObject({scope: 'all', usage: 'active', term: undefined});
 await act(async () => {useSelect().props.onChange({target: {value: 'unused'}});});
 expect(state.filters.usage).toBe('unused');
 const search = view.root.findAllByType('input').find(row => row.props.placeholder === 'Search schemes')!;
 await act(async () => {search.props.onChange({target: {value: 'retained algebra'}});});
 await act(async () => {useSelect().props.onChange({target: {value: 'archived'}});});
 expect(state.filters).toMatchObject({scope: 'all', usage: 'archived'});
 expect(search.props.value).toBe('retained algebra');
 expect(JSON.stringify(view.toJSON())).toContain('No schemes match these filters');
 await act(async () => view.unmount());
});


it('keeps authorized retained class results visible once across usage changes and restoration', async () => {
 state.query = new URLSearchParams('scope=all&cohort=2&cohort_subject=22');
 const plan = { id: 7, title: 'Retained plan', subject_name: 'Algebra', applications: [
   { id: 1, cohort: 1, cohort_subject: 11, status: 'SUSPENDED' },
   { id: 2, cohort: 2, cohort_subject: 22, status: 'SUSPENDED' },
 ], archived_at: '2026-12-18' } as SchemeOfWork;
 state.schemes = [plan];
 let view!: ReactTestRenderer;
 await act(async () => { view = create(createElement(SchemesPage)); });
 const cards = () => view.root.findAllByType('h3').filter(row => row.children.join('') === 'Algebra');
 expect(cards()).toHaveLength(0);
 for (const usage of ['archived', 'all', 'unused']) {
   if (usage === 'unused') { plan.archived_at = null; plan.applications[1].status = 'DETACHED'; }
   await act(async () => { view.root.findAllByType('select').find(row => row.props.value === state.filters.usage)!.props.onChange({target: {value: usage}}); });
   expect(cards()).toHaveLength(1);
   expect(view.root.findAllByType('a').some(row => String(row.props.href).includes('application=2') && String(row.props.href).includes('application_mode=historical'))).toBe(true);
 }
 plan.applications[1].status = 'ACTIVE';
 await act(async () => { view.root.findAllByType('select').find(row => row.props.value === state.filters.usage)!.props.onChange({target: {value: 'active'}}); });
 expect(cards()).toHaveLength(1);
 await act(async () => view.unmount());
});

it('keeps active destinations stable across discovery changes and reactivation', async () => {
 const plan = { id: 7, title: 'Shared', applications: [
   { id: 1, status: 'ACTIVE', cohort_name: 'Active' },
   { id: 2, status: 'DETACHED', cohort_name: 'Retained' },
 ] } as SchemeOfWork;
 state.schemes = [plan];
 let view!: ReactTestRenderer;
 await act(async () => { view = create(createElement(SchemesPage)); });
 const destination = (id: number) => view.root.findAllByType('a').find(row => String(row.props.href).includes('application=' + id));
 const change = async (usage: string) => { await act(async () => view.root.findAllByType('select').find(row => row.props.value === state.filters.usage)!.props.onChange({target: {value: usage}})); };
 const activeHref = destination(1)!.props.href;
 expect(destination(2)).toBeUndefined();
 await change('all');
 expect(new URL(destination(1)!.props.href, 'http://localhost').searchParams.get('application')).toBe(new URL(activeHref, 'http://localhost').searchParams.get('application'));
 expect(destination(2)!.props.href).toContain('application_mode=historical');
 plan.applications[1].status = 'ACTIVE';
 for (const usage of ['active', 'all', 'active']) {
   await change(usage);
   expect(new URL(destination(1)!.props.href, 'http://localhost').searchParams.get('application')).toBe(new URL(activeHref, 'http://localhost').searchParams.get('application'));
   expect(destination(2)!.props.href).not.toContain('application_mode=historical');
 }
 await act(async () => view.unmount());
});

it('restores discovery from the URL and carries it into shared-plan navigation', async () => {
 state.query = new URLSearchParams('scope=all&usage=unused');
 state.schemes = [{id: 7, title: 'Reusable', usage_state: 'UNUSED', applications: []} as unknown as SchemeOfWork];
 let view!: ReactTestRenderer;
 await act(async () => {view = create(createElement(SchemesPage));});
 expect(state.filters).toMatchObject({scope: 'all', usage: 'unused'});
 const open = view.root.findAllByType('button').find(row => row.children.includes('View plan'))!;
 await act(async () => open.props.onClick());
 const destination = new URL(state.push.mock.calls.at(-1)![0], 'http://localhost');
 expect(destination.searchParams.get('returnTo')).toBe('/schemes?usage=unused&scope=all');
 await act(async () => view.unmount());
});
