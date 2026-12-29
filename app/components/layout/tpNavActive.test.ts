import { describe, expect, it } from 'vitest';
import { isNavHrefActive } from './navConfig';

describe('Teaching Practice navigation', () => {
  it('highlights only the active coordinator destination', () => {
    const hrefs = [
      '/teaching-practice',
      '/teaching-practice/periods',
      '/teaching-practice/students',
      '/teaching-practice/lecturers',
      '/teaching-practice/regions',
      '/teaching-practice/supervision',
      '/teaching-practice/settings',
    ];
    for (const current of hrefs) {
      expect(hrefs.filter((href) => isNavHrefActive(current, href))).toEqual([current]);
    }
  });
});
