import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { useSchemeLifecycle } from './useSchemes';

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ activeOrg: { id: 1 }, user: { id: 2 }, workspaceGeneration: 3 }),
}));
vi.mock('@/app/core/runtime/workspaceGeneration', () => ({
  captureWorkspaceAuthority: vi.fn(), isWorkspaceAuthorityCurrent: () => true,
}));
vi.mock('@/app/core/hooks/useProtectedCommand', () => ({
  useProtectedCommand: ({ execute }: { execute: (value: unknown) => Promise<unknown> }) => ({
    submit: (content: (id: string) => unknown) => execute(content('operation')),
  }),
}));
vi.mock('@/app/core/api/schemes', () => ({ schemesAPI: {
  lifecycle: async () => ({ id: 4, revision: 2, action: 'unarchive', affected_application_ids: [8] }),
} }));

it('invalidates only affected scheme/application queries for the current actor and generation', async () => {
  const client = new QueryClient();
  const keys = [
    ['scheme-application-targets', 1, 2, 3, 4],
    ['preparation-entries', 1, 2, 3, 4, 8],
    ['scheme-preparation', 1, 2, 3, 99, 8],
    ['scheme-preparation', 1, 2, 3, 99, 9],
    ['scheme-application-targets', 1, 2, 3, 5],
    ['scheme-application-targets', 1, 7, 3, 4],
    ['scheme-application-targets', 1, 2, 6, 4],
    ['scheme-application-targets', 7, 2, 3, 4],
  ];
  keys.forEach(key => client.setQueryData(key, {}));
  let command!: ReturnType<typeof useSchemeLifecycle>;
  function Harness() { command = useSchemeLifecycle(4); return null; }
  let view!: ReturnType<typeof create>;
  await act(async () => { view = create(createElement(QueryClientProvider, { client }, createElement(Harness))); });
  await act(async () => { await command.submit(operation_id => ({ operation_id, expected_revision: 1, action: 'unarchive' })); });
  expect(keys.map(key => client.getQueryState(key)?.isInvalidated)).toEqual([true, true, true, false, false, false, false, false]);
  await act(async () => view.unmount());
  client.clear();
});
