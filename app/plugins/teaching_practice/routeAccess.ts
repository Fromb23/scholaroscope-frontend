import { registerPluginRouteAccess } from '@/app/utils/pluginRouteAccess';

registerPluginRouteAccess({
  key: 'teaching-practice-route-access',
  rules: [
    { pattern: /^\/teaching-practice\/periods$/, requiredPermissions: ['teaching_practice.programme.manage'] },
    { pattern: /^\/teaching-practice\/students$/, requiredPermissions: ['teaching_practice.roster.view'] },
    { pattern: /^\/teaching-practice\/lecturers$/, requiredPermissions: ['teaching_practice.staff.invite'] },
    { pattern: /^\/teaching-practice\/regions$/, requiredPermissions: ['teaching_practice.allocation.manage'] },
    { pattern: /^\/teaching-practice\/supervision$/, requiredPermissions: ['teaching_practice.roster.view'] },
    { pattern: /^\/teaching-practice\/settings$/, requiredPermissions: ['teaching_practice.links.manage'] },
    { pattern: /^\/teaching-practice(?:\/|$)/, requiredPermissions: ['teaching_practice.lobby.view'] },
  ],
});
