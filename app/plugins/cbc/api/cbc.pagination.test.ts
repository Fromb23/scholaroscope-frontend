import { describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/app/core/api/client';
import { evidenceAPI } from './cbc';
vi.mock('@/app/core/api/client', () => ({ apiClient: { get: vi.fn(), defaults: { baseURL: 'https://api.scholaroscope.com/api' } } }));
describe('evidence pagination adapter', () => {
  it('takes only the page from a trusted link and preserves caller filters', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { count: 0, results: [], next: null, previous: null } });
    await evidenceAPI.getAll({ source_type: 'SESSION', source_id: 80 }, 'https://api.scholaroscope.com/api/cbc/evidence/?page=2&source_id=99&source_type=PROJECT');
    expect(apiClient.get).toHaveBeenLastCalledWith('/cbc/evidence/', { params: { source_type: 'SESSION', source_id: 80, page: '2' }, signal: undefined });
  });
  it.each(['https://evil.example/api/cbc/evidence/?page=2', 'https://api.scholaroscope.com/other/?page=2', 'https://api.scholaroscope.com/api/sessions/?page=2', 'https://api.scholaroscope.com/api/cbc/evidence/?page=bad'])('rejects unsafe or malformed pagination %s', async next => {
    await expect(evidenceAPI.getAll({ source_type: 'SESSION', source_id: 80 }, next)).rejects.toThrow();
  });
});
