import { GraduationCap } from 'lucide-react';
import { registerPluginNavigationEntry } from '@/app/core/registry/pluginNavigation';

for (const slot of ['admin.primary.afterDashboard', 'instructor.primary.afterDashboard'] as const) {
  registerPluginNavigationEntry({
    key: `teaching-practice-${slot}`,
    slot,
    resolve: ({ capabilities }) => capabilities?.workspace_mode === 'ADMISSION_ONLY'
      && capabilities.authorization?.permission_keys?.includes('teaching_practice.lobby.view')
      ? { name: 'Teaching Practice', href: '/teaching-practice', icon: GraduationCap }
      : null,
  });
}
