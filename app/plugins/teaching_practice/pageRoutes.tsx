import { registerPluginPageRoute } from '@/app/core/registry/pluginRoutes';
import CoordinatorSection, { type CoordinatorSectionName } from './CoordinatorSection';
import TeachingPracticeLobby from './TeachingPracticeLobby';

registerPluginPageRoute('teachingPractice.lobby', TeachingPracticeLobby);

for (const section of ['periods', 'students', 'lecturers', 'regions', 'supervision', 'settings'] as CoordinatorSectionName[]) {
  registerPluginPageRoute(`teachingPractice.${section}`, () => <CoordinatorSection section={section} />);
}
