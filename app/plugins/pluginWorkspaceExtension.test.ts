import { describe, expect, it } from 'vitest';
import { getWorkspaceEntry, selectPluginManifestEntries, type PluginId, type PluginManifestEntry } from './manifest';
import { getPluginNavigationItems, registerPluginNavigationEntry, type PluginNavigationContext } from '@/app/core/registry/pluginNavigation';
import { getPluginPageRoute, registerPluginPageRoute } from '@/app/core/registry/pluginRoutes';
import { registerPluginRouteAccess } from '@/app/utils/pluginRouteAccess';
import { resolveWorkspaceHomeRoute, routeAllowedForContext } from '@/app/utils/routeAccess';
import { registerPageIdentityRoute, resolvePageIdentity } from '@/app/core/pageIdentity/pageIdentity';
import type { WorkspaceCapabilities } from '@/app/core/types/auth';
import { Puzzle } from 'lucide-react';

// A test-only operating plugin. It is never added to the production manifest.
const fixture: PluginManifestEntry = {
  id: 'synthetic_workspace' as PluginId,
  label: 'Synthetic workspace',
  routePatterns: [/^\/synthetic(?:\/|$)/],
  navigationSlots: ['workspace.primary'],
  workspaceEntry: {
    route: '/synthetic',
    mode: 'SYNTHETIC_ONLY',
    requiredCapability: 'synthetic_workspace',
    requiredPermissions: ['synthetic.open'],
  },
  shouldLoad: ({ capabilities }) => getWorkspaceEntry(capabilities, [fixture]) !== null,
  load: async () => {},
};
const entries = [fixture];
const Page = () => null;

registerPluginNavigationEntry({
  key: 'synthetic-workspace-test', slot: 'workspace.primary',
  resolve: ({ capabilities }) => getWorkspaceEntry(capabilities, entries)
    ? { name: 'Synthetic', href: '/synthetic', icon: Puzzle } : null,
});
registerPluginPageRoute('synthetic.workspace', Page);
registerPluginRouteAccess({
  key: 'synthetic-workspace-test',
  rules: [
    { pattern: /^\/synthetic\/action$/, requiredPermissions: ['synthetic.action'] },
    { pattern: /^\/synthetic\/?$/, requiredPermissions: ['synthetic.open'] },
  ],
});
registerPageIdentityRoute({ pattern: /^\/synthetic$/, descriptor: { pageKind: 'synthetic.workspace', displayLabel: 'Synthetic' } });

function capabilities(enabled = true, permissions = ['synthetic.open']): WorkspaceCapabilities {
  return {
    can_teach: false, can_manage_academic_setup: false, can_manage_learners: false,
    can_manage_cohorts: false, can_manage_subjects: false, can_manage_assessments: false,
    can_view_reports: false, can_manage_staff: false, is_workspace_owner: false,
    workspace_mode: 'SYNTHETIC_ONLY', workspace_behavior: 'SYNTHETIC_ONLY',
    product_capabilities: { synthetic_workspace: { enabled } },
    authorization: { enforced: true, permission_keys: permissions, roles: [] },
  };
}

describe('synthetic plugin workspace contract', () => {
  it('resolves the entry, navigation, identity and registered page deterministically', () => {
    const caps = capabilities();
    const context = { activeOrg: null, capabilities: caps, curriculumTypes: [], enabledFeatures: [], pathname: '/synthetic' };
    expect(selectPluginManifestEntries(context, entries)).toEqual(entries);
    expect(resolveWorkspaceHomeRoute(caps, null, entries)).toBe('/synthetic');
    expect(getPluginNavigationItems('workspace.primary', { capabilities: caps } as PluginNavigationContext)
      .some((item) => item.href === '/synthetic')).toBe(true);
    expect(resolvePageIdentity('/synthetic').pageKind).toBe('synthetic.workspace');
    expect(getPluginPageRoute('synthetic.workspace')).toBe(Page);
  });

  it('keeps the first registration on key and identity collisions', () => {
    const competingEntry: PluginManifestEntry = {
      ...fixture,
      id: 'synthetic_competitor' as PluginId,
      workspaceEntry: { ...fixture.workspaceEntry!, route: '/synthetic/competing' },
    };
    expect(getWorkspaceEntry(capabilities(), [fixture, competingEntry])?.route).toBe('/synthetic');
    expect(resolveWorkspaceHomeRoute(capabilities(), null, [fixture, competingEntry])).toBe('/synthetic');
    registerPluginPageRoute('synthetic.workspace', () => null);
    registerPageIdentityRoute({ pattern: /^\/synthetic$/, descriptor: { pageKind: 'collision', displayLabel: 'Collision' } });
    registerPluginNavigationEntry({ key: 'synthetic-workspace-test', slot: 'workspace.primary', resolve: () => null });
    registerPluginRouteAccess({ key: 'synthetic-workspace-test', rules: [{ pattern: /^\/synthetic$/, requiredPermissions: ['collision'] }] });
    expect(getPluginPageRoute('synthetic.workspace')).toBe(Page);
    expect(resolvePageIdentity('/synthetic').pageKind).toBe('synthetic.workspace');
    expect(getPluginNavigationItems('workspace.primary', { capabilities: capabilities() } as PluginNavigationContext)
      .some((item) => item.href === '/synthetic')).toBe(true);
    expect(routeAllowedForContext('/synthetic', { capabilities: capabilities(), operatingContext: null }, entries)).toBe(true);
  });

  it('denies a disabled plugin, missing permissions and unregistered routes', () => {
    for (const caps of [capabilities(false), capabilities(true, [])]) {
      expect(selectPluginManifestEntries({ activeOrg: null, capabilities: caps, curriculumTypes: [], enabledFeatures: [], pathname: '/synthetic' }, entries)).toEqual([]);
      expect(resolveWorkspaceHomeRoute(caps, null, entries)).toBeNull();
      expect(routeAllowedForContext('/synthetic', { capabilities: caps, operatingContext: null }, entries)).toBe(false);
      expect(getPluginNavigationItems('workspace.primary', { capabilities: caps } as PluginNavigationContext)
        .some((item) => item.href === '/synthetic')).toBe(false);
    }
    const caps = capabilities();
    expect(routeAllowedForContext('/synthetic/action', { capabilities: caps, operatingContext: null }, entries)).toBe(false);
    expect(routeAllowedForContext('/synthetic/unknown', { capabilities: caps, operatingContext: null }, entries)).toBe(false);
    expect(routeAllowedForContext('/synthetic/action', { capabilities: capabilities(true, ['synthetic.open', 'synthetic.action']), operatingContext: null }, entries)).toBe(true);
  });
});
