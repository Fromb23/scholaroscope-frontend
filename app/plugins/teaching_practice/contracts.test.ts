import { describe, expect, it, vi } from 'vitest';

const { get, post, patch } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/app/core/api/client', () => ({ apiClient: { get, post, patch } }));

describe('Teaching Practice configuration contracts', () => {
  it('sends only period creation fields and uses authoritative response', async () => {
    const { tpConfigurationAPI } = await import('./api');
    const period = { id: 4, name: 'Practice', code: 'TP-1', starts_on: '2027-01-01', ends_on: '2027-03-31', status: 'DRAFT', configuration_ready: false };
    post.mockResolvedValueOnce({ data: period });
    expect(await tpConfigurationAPI.createPeriod({ name: period.name, code: period.code, starts_on: period.starts_on, ends_on: period.ends_on })).toEqual(period);
    expect(post).toHaveBeenCalledWith('/teaching-practice/periods/', { name: period.name, code: period.code, starts_on: period.starts_on, ends_on: period.ends_on });
  });

  it('uses backend link issuance and revocation contracts', async () => {
    const { tpConfigurationAPI } = await import('./api');
    post.mockResolvedValueOnce({ data: { enrollment_url: 'https://frontend.test/teaching-practice/student?token=secret' } });
    expect((await tpConfigurationAPI.issueLink(4, 14)).enrollment_url).toContain('/teaching-practice/student');
    expect(post).toHaveBeenCalledWith('/teaching-practice/links/', { period_id: 4, expires_in_days: 14 });
    post.mockResolvedValueOnce({ data: { id: 9, revoked_at: '2027-01-02' } });
    await tpConfigurationAPI.revokeLink(9, 'Issued in error');
    expect(post).toHaveBeenCalledWith('/teaching-practice/links/9/revoke/', { reason: 'Issued in error' });
  });
});
