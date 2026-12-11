import { expect, it } from 'vitest';
import { extractFieldErrors, formatFieldLabel } from './fieldErrors';
it('preserves the safe curriculum scope HTTP 400 field message and drops unknown fields', () => {
    expect(extractFieldErrors({ curriculum_scope: ['Choose a scope from this scheme entry.'], internal_context: ['private'] })).toEqual({ curriculum_scope: ['Choose a scope from this scheme entry.'] });
    expect(formatFieldLabel('curriculum_scope')).toBe('Curriculum scope');
});
