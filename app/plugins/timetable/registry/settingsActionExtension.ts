import { registerPluginSettingsAction } from '@/app/core/registry/pluginSettingsActions';
import { canManageTimetable, canViewOwnTimetable, canViewWorkspaceTimetable } from '../lib/access';

registerPluginSettingsAction('timetable', (capabilities) => {
  if (canManageTimetable(capabilities) || canViewWorkspaceTimetable(capabilities)) {
    return {
      href: '/timetable/workspace',
      label: canManageTimetable(capabilities) ? 'Manage timetable' : 'Open workspace timetable',
    };
  }
  if (canViewOwnTimetable(capabilities)) {
    return { href: '/timetable/my', label: 'Open my timetable' };
  }
  return null;
});
