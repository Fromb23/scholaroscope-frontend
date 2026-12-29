import { describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { getPluginPageRoute } from '@/app/core/registry/pluginRoutes';
import { loadPluginById } from '@/app/plugins/loadPlugin';
import CoordinatorSection from './CoordinatorSection';
import TeachingPracticeLobby from './TeachingPracticeLobby';

describe('Teaching Practice registered pages', () => {
  it('finishes page registration during plugin loading without another lazy boundary', async () => {
    await loadPluginById('teaching_practice');

    expect(getPluginPageRoute('teachingPractice.lobby')).toBe(TeachingPracticeLobby);
    for (const section of ['periods', 'students', 'lecturers', 'regions', 'supervision', 'settings'] as const) {
      const Page = getPluginPageRoute(`teachingPractice.${section}`);
      expect(Page).not.toBeNull();
      expect((Page as unknown as { $$typeof?: symbol }).$$typeof).not.toBe(Symbol.for('react.lazy'));
      const element = (Page as () => ReactElement<{ section: string }>)();
      expect(element.type).toBe(CoordinatorSection);
      expect(element.props.section).toBe(section);
    }
  });

  it('keeps other renderer consumers registered', async () => {
    await loadPluginById('timetable');
    await loadPluginById('cbc');

    expect(getPluginPageRoute('timetable.landing')).not.toBeNull();
    expect(getPluginPageRoute('timetable.my')).not.toBeNull();
    expect(getPluginPageRoute('cbc.assessmentReport.cohort')).not.toBeNull();
    expect(getPluginPageRoute('cbc.assessmentReport.learner')).not.toBeNull();
  });
});
