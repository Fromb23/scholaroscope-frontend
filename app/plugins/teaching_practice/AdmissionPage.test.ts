import { describe, expect, it } from 'vitest';
import { previewFailure } from './AdmissionPage';

describe('admission preview errors', () => {
  it('identifies invalid and expired links from the server', () => {
    expect(previewFailure({ response: { status: 404 } })).toBe('invalid');
    expect(previewFailure({ response: { status: 410 } })).toBe('invalid');
  });

  it('keeps transport and temporary server failures distinct from invalid links', () => {
    expect(previewFailure({ message: 'Network Error' })).toBe('network');
    expect(previewFailure({ response: { status: 503 } })).toBe('server');
  });
});
