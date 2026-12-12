import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { CBCCohortSubjectPanel } from './CBCCohortSubjectPanel';

const state = vi.hoisted(() => ({ selfManaged: true, actor: 1, added: false, mutations: false }));
const context = { cohortId: 1, isHistorical: false, curriculumId: 2, curriculumType: 'CBE', cohortLevel: 'grade10' };
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({
  activeOrg: { id: 2 }, user: { id: state.actor }, workspaceGeneration: state.actor,
  capabilities: { workspace_behavior: state.selfManaged ? 'SELF_MANAGED' : 'INSTITUTION' },
}) }));
vi.mock('@/app/plugins/cbc/api/pathways', () => ({ cbcPathwayAPI: {
  getCohortAllowedSubjects: async () => ({ summary: { status: state.added || !state.mutations ? 'READY' : 'NEEDS_SETUP', status_label: state.added || !state.mutations ? 'Ready' : 'Needs setup', description: 'Your selected teaching subjects are ready.' }, core: [], pathway_allowed_subjects: state.mutations ? [{ subject_id: 4, subject_profile_id: 8, subject_name: 'Music', category: 'PATHWAY', added_to_class: state.added, locked: false, is_content_ready: true, ui_action_label: 'Add' }] : [] }),
} }));
vi.mock('next/link', () => ({ default: (props: object) => createElement('a', props) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('uses freelance teaching-subject language and resets the panel across actor changes', async () => {
  let view!: ReturnType<typeof create>;
  await act(async () => { view = create(createElement(CBCCohortSubjectPanel, context)); });
  expect(JSON.stringify(view.toJSON())).toContain('Your teaching subjects');
  expect(JSON.stringify(view.toJSON())).not.toContain('These subjects are compulsory');
  state.actor = 3;
  state.selfManaged = false;
  await act(async () => view.update(createElement(CBCCohortSubjectPanel, context)));
  expect(JSON.stringify(view.toJSON())).toContain('Class Subject Setup');
  expect(JSON.stringify(view.toJSON())).toContain('These subjects are compulsory');
  await act(async () => view.unmount());
});

vi.mock('@/app/core/api/academic', () => ({ cohortAPI: {
  assignSubject: async () => { state.added = true; return {}; },
  removeSubject: async () => { state.added = false; },
} }));

it('reloads server readiness and refreshes the parent after adding and removing a subject', async () => {
  state.mutations = true;
  state.selfManaged = true;
  const refreshParent = vi.fn();
  let view!: ReturnType<typeof create>;
  await act(async () => { view = create(createElement(CBCCohortSubjectPanel, { ...context, onSubjectsChanged: refreshParent })); });
  expect(JSON.stringify(view.toJSON())).toContain('Needs setup');
  await act(async () => { await view.root.findAllByType('button').find(button => button.children.includes('Add'))!.props.onClick(); });
  expect(JSON.stringify(view.toJSON())).not.toContain('Needs setup');
  expect(refreshParent).toHaveBeenCalledTimes(1);
  await act(async () => { await view.root.findAllByType('button').find(button => button.children.includes('Remove'))!.props.onClick(); });
  expect(JSON.stringify(view.toJSON())).toContain('Needs setup');
  expect(refreshParent).toHaveBeenCalledTimes(2);
  await act(async () => view.unmount());
});
