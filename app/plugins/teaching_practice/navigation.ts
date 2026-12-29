import { CalendarDays, ClipboardCheck, GraduationCap, Home, MapPin, Settings, Users } from 'lucide-react';
import { registerPluginNavigationEntry } from '@/app/core/registry/pluginNavigation';

for (const slot of ['admin.primary.afterDashboard', 'instructor.primary.afterDashboard'] as const) {
  registerPluginNavigationEntry({
    key: `teaching-practice-${slot}`,
    slot,
    resolve: ({ capabilities }) => {
      const keys = capabilities?.authorization?.permission_keys ?? [];
      if (capabilities?.workspace_mode !== 'ADMISSION_ONLY' || !keys.includes('teaching_practice.lobby.view')) return null;
      if (!keys.includes('teaching_practice.programme.manage')) return { name: 'Teaching Practice', href: '/teaching-practice', icon: GraduationCap };
      return [
        { name: 'Overview', href: '/teaching-practice', icon: Home },
        { name: 'Practice periods', href: '/teaching-practice/periods', icon: CalendarDays },
        ...(keys.includes('teaching_practice.roster.view') ? [{ name: 'Student teachers', href: '/teaching-practice/students', icon: Users }] : []),
        ...(keys.includes('teaching_practice.staff.invite') ? [{ name: 'Lecturers', href: '/teaching-practice/lecturers', icon: GraduationCap }] : []),
        ...(keys.includes('teaching_practice.allocation.manage') ? [{ name: 'Regions & zones', href: '/teaching-practice/regions', icon: MapPin }] : []),
        ...(keys.includes('teaching_practice.roster.view') ? [{ name: 'Supervision', href: '/teaching-practice/supervision', icon: ClipboardCheck }] : []),
        ...(keys.includes('teaching_practice.links.manage') ? [{ name: 'Settings', href: '/teaching-practice/settings', icon: Settings }] : []),
      ];
    },
  });
}
