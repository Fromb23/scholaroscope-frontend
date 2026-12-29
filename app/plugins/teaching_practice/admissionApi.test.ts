import { beforeEach, describe, expect, it, vi } from 'vitest';

const { create, get, post } = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn(), post: vi.fn() }));
vi.mock('axios', () => {
  create.mockReturnValue({ get, post });
  return { default: { create } };
});

import { admissionAPI } from './admissionApi';

describe('public Teaching Practice admission transport', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('uses an anonymous client without a Cache-Control request header', () => {
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ withCredentials: false }));
    expect(create.mock.calls[0][0]).not.toHaveProperty('headers');
  });

  it.each(['staff', 'student'] as const)('previews a valid %s link', async (audience) => {
    const preview = { organization: { name: 'University' }, audience };
    get.mockResolvedValue({ data: preview });
    await expect(admissionAPI.preview(audience, 'token')).resolves.toEqual(preview);
    expect(get).toHaveBeenCalledWith(`/teaching-practice/admissions/${audience}/`, { params: { token: 'token' } });
  });

  it.each(['staff', 'student'] as const)('sends public %s admission requests through the anonymous client', async (audience) => {
    post.mockResolvedValue({ data: { address_id: 7 } });
    await expect(admissionAPI.operate(audience, 'challenge', { token: 'token' })).resolves.toEqual({ address_id: 7 });
    expect(post).toHaveBeenCalledWith(`/teaching-practice/admissions/${audience}/challenge/`, { token: 'token' });
  });
});
