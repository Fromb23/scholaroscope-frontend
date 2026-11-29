import { describe, expect, it, vi } from 'vitest';

import { logoutLocalFirst } from './logout';

describe('logout classroom draft lifecycle', () => {
  it('keeps logout local-first while starting draft purge and revocation', async () => {
    let resolvePurge!: () => void;
    const order: string[] = [];
    const result = logoutLocalFirst({
      markLogoutStarted: () => order.push('started'),
      clearAuthState: () => order.push('cleared'),
      setLoading: () => order.push('loading-cleared'),
      purgeLocalDrafts: vi.fn(() => new Promise<void>((resolve) => { resolvePurge = resolve; })),
      revokeSession: vi.fn(async () => { order.push('revocation'); }),
    });

    await expect(result).resolves.toBeUndefined();
    expect(order.slice(0, 3)).toEqual(['started', 'cleared', 'loading-cleared']);
    expect(order).toContain('revocation');
    resolvePurge();
  });

  it('reports purge failure honestly without restoring signed-in state', async () => {
    const reportDraftPurgeFailure = vi.fn();
    const clearAuthState = vi.fn();
    await logoutLocalFirst({
      clearAuthState,
      setLoading: vi.fn(),
      purgeLocalDrafts: vi.fn().mockRejectedValue(new Error('quota failure')),
      reportDraftPurgeFailure,
      revokeSession: vi.fn().mockResolvedValue(undefined),
    });
    await Promise.resolve();
    expect(clearAuthState).toHaveBeenCalledTimes(1);
    expect(reportDraftPurgeFailure).toHaveBeenCalledTimes(1);
  });
});
