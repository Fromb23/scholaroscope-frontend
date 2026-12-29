import { createElement, useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  pathname: '/teaching-practice',
  workspaceMode: 'ADMISSION_ONLY',
  unstableAuthority: false,
  universityAuth: {
    user: { id: 11 }, activeOrg: { id: 7, org_type: 'INSTITUTION' },
    capabilities: { workspace_mode: 'ADMISSION_ONLY' }, loading: false,
  },
  schoolAuth: {
    user: { id: 11 }, activeOrg: { id: 8, org_type: 'INSTITUTION' },
    capabilities: { workspace_mode: 'SCHOOL' }, loading: false,
  },
  optionalAuth: {
    user: { id: 11 }, activeOrg: { id: 8, org_type: 'INSTITUTION' },
    capabilities: { workspace_mode: 'SCHOOL_OPTIONAL' }, loading: false,
  },
  emptyPlugins: [] as unknown[],
  loaded: new Set<string>(),
  loads: [] as string[],
  failOptional: false,
  actions: 0,
  renders: 0,
  curriculumReads: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => fixture.pathname }));
vi.mock('@/app/context/AuthContext', () => ({
  useAuth: () => {
    const auth = fixture.workspaceMode === 'ADMISSION_ONLY' ? fixture.universityAuth
      : fixture.workspaceMode === 'SCHOOL_OPTIONAL' ? fixture.optionalAuth : fixture.schoolAuth;
    return fixture.unstableAuthority
      ? { ...auth, activeOrg: { ...auth.activeOrg }, capabilities: { ...auth.capabilities } }
      : auth;
  },
}));
vi.mock('@/app/context/OrganizationContext', () => ({
  useOrganizationContext: () => ({ organizationId: fixture.workspaceMode === 'ADMISSION_ONLY' ? 7 : 8 }),
}));
vi.mock('@/app/core/hooks/usePlugins', () => ({ usePlugins: () => ({ plugins: fixture.emptyPlugins }) }));
vi.mock('@/app/core/api/academic', () => ({
  academicYearAPI: {}, academicLifecycleAPI: {}, termAPI: {}, termCalendarEventAPI: {},
  curriculumAPI: { getAll: fixture.curriculumReads }, subjectAPI: {}, cohortAPI: {},
  cohortSubjectAPI: {}, learnerSubjectOptionsAPI: {},
}));
vi.mock('./manifest', () => {
  const entries = {
    teaching_practice: { id: 'teaching_practice', label: 'Teaching Practice' },
    schemes: { id: 'schemes', label: 'Schemes' },
    announcements: { id: 'announcements', label: 'Announcements' },
  };
  return {
    isPluginWorkspaceMode: (mode: string) => mode === 'ADMISSION_ONLY',
    pluginManifestById: entries,
    getRequiredPluginIdsForPath: (path: string) => path.startsWith('/teaching-practice')
      ? ['teaching_practice'] : path.startsWith('/schemes') ? ['schemes']
        : path.startsWith('/announcements') ? ['announcements'] : [],
    selectPluginManifestEntries: (context: { capabilities: { workspace_mode: string } }) =>
      context.capabilities.workspace_mode === 'ADMISSION_ONLY'
        ? [entries.teaching_practice]
        : context.capabilities.workspace_mode === 'SCHOOL_OPTIONAL'
          ? [entries.schemes, entries.announcements] : [entries.schemes],
  };
});
vi.mock('./loadPlugin', () => ({
  PluginLoadError: class PluginLoadError extends Error {
    pluginId: string;
    pluginLabel: string;
    constructor(entry: { id: string; label: string }, cause: unknown) {
      super('Plugin failed', { cause });
      this.pluginId = entry.id;
      this.pluginLabel = entry.label;
    }
  },
  getLoadedPluginIds: () => [...fixture.loaded],
  isPluginLoaded: (id: string) => fixture.loaded.has(id),
  loadPlugin: async (entry: { id: string }) => {
    fixture.loads.push(entry.id);
    if (entry.id === 'announcements' && fixture.failOptional) throw new Error('optional unavailable');
    fixture.loaded.add(entry.id);
  },
}));

import { PluginRegistryProvider, usePluginRegistryStatus } from './PluginRegistryProvider';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let latest: ReturnType<typeof usePluginRegistryStatus>;
function navigate() { fixture.pathname = '/schemes'; }
function navigateWithinUniversity() { fixture.pathname = '/teaching-practice/lecturers'; }
function runAction() { fixture.actions += 1; }
function Workspace() {
  const status = usePluginRegistryStatus();
  useEffect(() => {
    fixture.renders += 1;
    if (fixture.renders > 30) throw new Error('Plugin registry did not settle');
    latest = status;
  });
  return createElement('workspace', null,
    createElement('button', { onClick: navigateWithinUniversity }, 'University sidebar navigation'),
    createElement('button', { onClick: navigate }, 'School sidebar navigation'),
    createElement('button', { onClick: runAction }, 'Page action'),
  );
}

function tree(client: QueryClient) {
  return createElement(QueryClientProvider, { client },
    createElement(PluginRegistryProvider, null, createElement(Workspace)));
}

describe('PluginRegistryProvider disabled curriculum query', () => {
  beforeEach(() => {
    fixture.pathname = '/teaching-practice';
    fixture.workspaceMode = 'ADMISSION_ONLY';
    fixture.unstableAuthority = false;
    fixture.loaded.clear();
    fixture.loads.length = 0;
    fixture.failOptional = false;
    fixture.actions = 0;
    fixture.renders = 0;
    fixture.curriculumReads.mockReset().mockResolvedValue([]);
  });

  it('settles, loads plugins and responds to navigation, actions and workspace switching', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(tree(client));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fixture.renders).toBeLessThan(30);
    expect(fixture.curriculumReads).not.toHaveBeenCalled();
    expect(fixture.loads).toEqual(['teaching_practice']);
    expect(latest.isRoutePluginLoading).toBe(false);

    await act(async () => {
      renderer.root.findByProps({ children: 'University sidebar navigation' }).props.onClick();
      renderer.update(tree(client));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(latest.routeRequiredPluginIds).toEqual(['teaching_practice']);
    expect(fixture.loads).toEqual(['teaching_practice']);

    await act(async () => {
      renderer.root.findByProps({ children: 'Page action' }).props.onClick();
      fixture.workspaceMode = 'SCHOOL';
      renderer.root.findByProps({ children: 'School sidebar navigation' }).props.onClick();
      renderer.update(tree(client));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fixture.actions).toBe(1);
    expect(fixture.loads).toEqual(['teaching_practice', 'schemes']);
    expect(latest.isRoutePluginLoading).toBe(false);
    expect(fixture.curriculumReads).toHaveBeenCalledTimes(1);

    await act(async () => {
      fixture.workspaceMode = 'ADMISSION_ONLY';
      fixture.pathname = '/teaching-practice';
      renderer.update(tree(client));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(latest.selectedPluginIds).toEqual(['teaching_practice']);
    expect(fixture.loads).toEqual(['teaching_practice', 'schemes']);
    await act(async () => renderer.unmount());
  });

  it('keeps a successfully loaded route usable when an optional plugin fails', async () => {
    fixture.workspaceMode = 'SCHOOL_OPTIONAL';
    fixture.pathname = '/schemes';
    fixture.unstableAuthority = true;
    fixture.failOptional = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let renderer!: ReactTestRenderer;
    await act(async () => {
      renderer = create(tree(client));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fixture.loads).toEqual(['schemes', 'announcements']);
    expect(latest.loadedPluginIds).toContain('schemes');
    expect(latest.isRoutePluginLoading).toBe(false);
    expect(latest.error?.pluginId).toBe('announcements');
    await act(async () => renderer.unmount());
  });
});
