import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';
import { CBCCohortSubjectPanel } from './CBCCohortSubjectPanel';

const state = vi.hoisted(() => ({ selfManaged: true, actor: 1 }));
const context = { cohortId: 1, isHistorical: false, curriculumId: 2, curriculumType: 'CBE', cohortLevel: 'grade10' };
vi.mock('@/app/context/AuthContext', () => ({ useAuth: () => ({
  activeOrg: { id: 2 }, user: { id: state.actor }, workspaceGeneration: state.actor,
  capabilities: { workspace_behavior: state.selfManaged ? 'SELF_MANAGED' : 'INSTITUTION' },
}) }));
vi.mock('@/app/plugins/cbc/api/pathways', () => ({ cbcPathwayAPI: {
  getCohortAllowedSubjects: async () => ({ summary: { status: 'READY', status_label: 'Ready', description: 'Your selected teaching subjects are ready.' }, core: [], pathway_allowed_subjects: [] }),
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
