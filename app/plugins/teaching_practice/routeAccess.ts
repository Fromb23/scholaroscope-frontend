import { registerPluginRouteAccess } from '@/app/utils/pluginRouteAccess';

registerPluginRouteAccess({
  key: 'teaching-practice-route-access',
  rules: [{ pattern: /^\/teaching-practice(?:\/|$)/, requiredPermissions: ['teaching_practice.lobby.view'] }],
});
