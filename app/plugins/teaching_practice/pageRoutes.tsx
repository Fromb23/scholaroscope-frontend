import { lazy } from 'react';
import { registerPluginPageRoute } from '@/app/core/registry/pluginRoutes';
import type { CoordinatorSectionName } from './CoordinatorSection';

registerPluginPageRoute('teachingPractice.lobby', lazy(() => import('./TeachingPracticeLobby')));

for (const section of ['periods', 'students', 'lecturers', 'regions', 'supervision', 'settings'] as CoordinatorSectionName[]) {
  const Page = lazy(async () => {
    const { default: CoordinatorSection } = await import('./CoordinatorSection');
    return { default: () => <CoordinatorSection section={section} /> };
  });
  registerPluginPageRoute(`teachingPractice.${section}`, Page);
}
