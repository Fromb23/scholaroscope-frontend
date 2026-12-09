import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CbcPublicationPanel } from './CbcPublicationPanel';

const mocks = vi.hoisted(() => ({
  getPublicationReview: vi.fn(),
  publishSubjectResult: vi.fn(),
  resolvePendingOperation: vi.fn(),
  pending: false,
}));

vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => ({ activeOrg: { id: 1 }, workspaceGeneration: 1 }),
}));
vi.mock('@/app/core/api/reporting', () => ({
  cbcReportingAPI: {
    getPublicationReview: mocks.getPublicationReview,
    publishSubjectResult: mocks.publishSubjectResult,
  },
}));
vi.mock('@/app/core/hooks/useProtectedCommand', () => ({
  useProtectedCommand: () => ({
    hasPendingOperation: mocks.pending,
    resolvePendingOperation: mocks.resolvePendingOperation,
    submit: (makeCommand: (id: string) => unknown) =>
      mocks.publishSubjectResult(5, makeCommand('reviewed-command')),
  }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const versions = {
  source_computed_at: '2026-12-09T10:00:00Z',
  assessment_computed_at: '2026-12-09T10:00:00Z',
  current_snapshot_id: null,
};

describe('CbcPublicationPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pending = false;
    mocks.getPublicationReview.mockResolvedValue({ result_id: 5, versions });
    mocks.publishSubjectResult.mockResolvedValue({ snapshot_id: 11 });
  });

  it('shows publication only after the server authorizes the review', async () => {
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(createElement(CbcPublicationPanel, { resultId: 5 })); });
    expect(renderer.root.findAllByType('button').map(button => button.children.join('')))
      .toContain('Publish reviewed result');
    await act(async () => {
      renderer.root.findAllByType('button').find(button => button.children.join('') === 'Publish reviewed result')!
        .props.onClick();
    });
    expect(mocks.publishSubjectResult).toHaveBeenCalledWith(5, {
      operation_id: 'reviewed-command',
      expected_revision: JSON.stringify(versions),
      expected_versions: versions,
    });
    expect(mocks.getPublicationReview).toHaveBeenCalledTimes(2);
  });

  it('does not expose publication controls when authority is denied', async () => {
    mocks.getPublicationReview.mockRejectedValue({ response: { status: 403 } });
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(createElement(CbcPublicationPanel, { resultId: 5 })); });
    expect(renderer.toJSON()).toBeNull();
  });

  it('recovers an unresolved publication and refreshes current state', async () => {
    mocks.pending = true;
    mocks.resolvePendingOperation.mockResolvedValue({ snapshot_id: 11 });
    let renderer!: ReactTestRenderer;
    await act(async () => { renderer = create(createElement(CbcPublicationPanel, { resultId: 5 })); });
    const recover = renderer.root.findAllByType('button').find(
      button => button.children.join('') === 'Recover accepted publication',
    );
    expect(recover).toBeDefined();
    await act(async () => { recover!.props.onClick(); });
    expect(mocks.resolvePendingOperation).toHaveBeenCalledOnce();
    expect(mocks.getPublicationReview).toHaveBeenCalledTimes(2);
    expect(mocks.publishSubjectResult).not.toHaveBeenCalled();
  });
});
