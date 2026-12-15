import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SchemeCapacitySummary } from './SchemeCapacitySummary';

describe('weekly capacity explanation', () => {
  it('keeps partial closures available and labels estimates', () => {
    const html = renderToStaticMarkup(createElement(SchemeCapacitySummary, { capacity: {
      capacity: 4, policy: {}, weeks: [{ week_number: 3, baseline: 6, available: 4, lost: 2,
        method: 'ESTIMATED', ambiguities: ['Assumed Monday to Friday'],
        events: [{ id: 1, title: 'public holiday', affects_learning: true }] }],
    } }));
    expect(html).toContain('4 of 6 lessons available');
    expect(html).toContain('2 affected by public holiday');
    expect(html).toContain('Estimated capacity');
    expect(html).toContain('Assumed Monday to Friday');
  });
});
