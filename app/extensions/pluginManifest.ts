'use client';

import type { ActiveOrg, WorkspaceCapabilities } from '@/app/core/types/auth';
import type { WorkspaceCapabilities as RouteWorkspaceCapabilities } from '@/app/utils/authorityTypes';
import { isSelfManagedTeachingWorkspace } from '@/app/core/lib/workspaces';
import { getProductCapability } from '@/app/core/lib/productCapabilities';
import {
  supportsAnnouncements,
  supportsInternalRequests,
} from '@/app/core/lib/workspaceGovernance';

export type PluginId = 'cbc' | 'cambridge' | 'announcements' | 'requests' | 'schemes' | 'themes' | 'timetable' | 'teaching_practice';

export type PluginLoadContext = {
  activeOrg?: ActiveOrg | null;
  capabilities: WorkspaceCapabilities;
  curriculumTypes: string[];
  enabledFeatures: string[];
  pathname: string;
};

export type PluginManifestEntry = {
  id: PluginId;
  label: string;
  curriculumTypes?: string[];
  featureFlags?: string[];
  routePatterns: RegExp[];
  ownsRoutes?: boolean;
  navigationSlots: string[];
  workspaceEntry?: {
    route: string;
    mode: string;
    requiredCapability: string;
    requiredPermissions: string[];
  };
  shouldLoad: (context: PluginLoadContext) => boolean;
  load: () => Promise<void>;
};

const CBC_CURRICULUM_TYPES = new Set(['CBC', 'CBE']);
const CAMBRIDGE_CURRICULUM_TYPES = new Set([
  'CAMBRIDGE',
  'CAM_PRIMARY',
  'CAM_LOWER_SEC',
  'CAM_UPPER_SEC',
  'CAM_ADVANCED',
]);

function normalize(value: string | null | undefined): string {
  return (value ?? '').trim().toUpperCase();
}

function hasCurriculumType(context: PluginLoadContext, types: Set<string>): boolean {
  return context.curriculumTypes.some((type) => types.has(normalize(type)));
}

function shouldLoadFromResolvedCapability(
  context: PluginLoadContext,
  pluginId: PluginId,
): boolean | null {
  const resolved = getProductCapability(context.capabilities, pluginId);
  if (resolved === null) {
    return null;
  }
  return resolved.enabled === true;
}

function hasLegacyInstalledFeature(context: PluginLoadContext, pluginId: PluginId): boolean {
  return context.enabledFeatures.some((feature) => feature === pluginId);
}

function routeMatches(context: PluginLoadContext, entry: Pick<PluginManifestEntry, 'routePatterns'>): boolean {
  return entry.routePatterns.some((pattern) => pattern.test(context.pathname));
}

function isPersonalOrFreelanceWorkspace(context: PluginLoadContext): boolean {
  return isSelfManagedTeachingWorkspace({
    orgType: context.activeOrg?.org_type,
    capabilities: context.capabilities,
  });
}

function hasAnyWorkspacePermission(context: PluginLoadContext, keys: string[]): boolean {
  const permissionKeys = context.capabilities.authorization?.permission_keys ?? [];
  return keys.some((key) => permissionKeys.includes(key));
}

function shouldLoadTimetable(context: PluginLoadContext): boolean {
  const explicitCapability = getProductCapability(context.capabilities, 'timetable.enabled');
  if (explicitCapability !== null) return explicitCapability.enabled === true;
  const pluginCapability = getProductCapability(context.capabilities, 'timetable');
  if (pluginCapability !== null) return pluginCapability.enabled === true;
  return routeMatches(context, pluginManifestById.timetable)
    || hasLegacyInstalledFeature(context, 'timetable')
    || hasAnyWorkspacePermission(context, [
      'timetable.view_own',
      'timetable.view_workspace',
      'timetable.manage',
    ]);
}

export const pluginManifest: PluginManifestEntry[] = [
  {
    id: 'teaching_practice',
    label: 'Teaching Practice',
    routePatterns: [/^\/teaching-practice(?:\/|$)/],
    navigationSlots: ['workspace.primary'],
    workspaceEntry: {
      route: '/teaching-practice',
      mode: 'ADMISSION_ONLY',
      requiredCapability: 'teaching_practice',
      requiredPermissions: ['teaching_practice.lobby.view'],
    },
    shouldLoad: (context) => context.capabilities.workspace_mode === 'ADMISSION_ONLY'
      && getProductCapability(context.capabilities, 'teaching_practice')?.enabled === true,
    load: async () => {
      const { registerTeachingPracticePlugin } = await import('../plugins/teaching_practice/register');
      await registerTeachingPracticePlugin();
    },
  },
  {
    id: 'cbc',
    label: 'CBC',
    curriculumTypes: ['CBC', 'CBE'],
    featureFlags: ['cbc'],
    routePatterns: [/^\/cbc(?:\/|$)/],
    navigationSlots: [
      'admin.primary.afterAssessments',
      'instructor.primary.afterAssessments',
    ],
    shouldLoad: (context) => {
      const resolved = shouldLoadFromResolvedCapability(context, 'cbc');
      if (resolved !== null) return resolved;
      return routeMatches(context, pluginManifestById.cbc)
        || hasLegacyInstalledFeature(context, 'cbc')
        || hasCurriculumType(context, CBC_CURRICULUM_TYPES);
    },
    load: async () => {
      const { registerCbcPlugin } = await import('../plugins/cbc/register');
      await registerCbcPlugin();
    },
  },
  {
    id: 'cambridge',
    label: 'Cambridge',
    curriculumTypes: [
      'CAMBRIDGE',
      'CAM_PRIMARY',
      'CAM_LOWER_SEC',
      'CAM_UPPER_SEC',
      'CAM_ADVANCED',
    ],
    featureFlags: ['cambridge'],
    routePatterns: [/^\/cambridge(?:\/|$)/],
    navigationSlots: [
      'admin.primary.afterAssessments',
      'instructor.primary.afterAssessments',
    ],
    shouldLoad: (context) => {
      const resolved = shouldLoadFromResolvedCapability(context, 'cambridge');
      if (resolved !== null) return resolved;
      return routeMatches(context, pluginManifestById.cambridge)
        || hasLegacyInstalledFeature(context, 'cambridge')
        || hasCurriculumType(context, CAMBRIDGE_CURRICULUM_TYPES);
    },
    load: async () => {
      const { registerCambridgePlugin } = await import('../plugins/cambridge/register');
      await registerCambridgePlugin();
    },
  },
  {
    id: 'announcements',
    label: 'Announcements',
    featureFlags: ['announcements'],
    routePatterns: [/^\/announcements(?:\/|$)/],
    navigationSlots: [
      'admin.secondary.beforeSettings',
      'instructor.secondary.beforeSubmitRequest',
    ],
    shouldLoad: (context) => {
      if (!supportsAnnouncements(context.capabilities)) return false;
      const resolved = shouldLoadFromResolvedCapability(context, 'announcements');
      if (resolved !== null) return resolved;
      return routeMatches(context, pluginManifestById.announcements)
        || hasLegacyInstalledFeature(context, 'announcements')
        || (
          !isPersonalOrFreelanceWorkspace(context)
          && hasAnyWorkspacePermission(context, ['announcements.view', 'announcements.create', 'announcements.manage'])
        );
    },
    load: async () => {
      const { registerAnnouncementsPlugin } = await import('../plugins/announcements/register');
      await registerAnnouncementsPlugin();
    },
  },
  {
    id: 'requests',
    label: 'Requests',
    featureFlags: ['requests'],
    routePatterns: [/^\/requests(?:\/|$)/],
    navigationSlots: [
      'admin.primary.afterDashboard',
      'instructor.primary.afterMySessions',
    ],
    shouldLoad: (context) => {
      if (!supportsInternalRequests(context.capabilities)) return false;
      const resolved = shouldLoadFromResolvedCapability(context, 'requests');
      if (resolved !== null) return resolved;
      return routeMatches(context, pluginManifestById.requests)
        || hasLegacyInstalledFeature(context, 'requests')
        || hasAnyWorkspacePermission(context, ['requests.view', 'requests.create', 'requests.review', 'requests.manage']);
    },
    load: async () => {
      const { registerRequestsPlugin } = await import('../plugins/requests/register');
      await registerRequestsPlugin();
    },
  },
  {
    id: 'schemes',
    label: 'Schemes',
    featureFlags: ['schemes'],
    routePatterns: [/^\/schemes(?:\/|$)/],
    navigationSlots: [
      'admin.primary.afterDashboard',
      'instructor.primary.afterDashboard',
    ],
    shouldLoad: (context) => {
      const resolved = shouldLoadFromResolvedCapability(context, 'schemes');
      if (resolved !== null) return resolved;
      return routeMatches(context, pluginManifestById.schemes)
        || hasLegacyInstalledFeature(context, 'schemes');
    },
    load: async () => {
      const { registerSchemesPlugin } = await import('../plugins/schemes/register');
      await registerSchemesPlugin();
    },
  },
  {
    id: 'themes',
    label: 'Themes',
    ownsRoutes: false,
    featureFlags: ['themes'],
    routePatterns: [/^\/settings(?:\/|$)/],
    navigationSlots: [],
    shouldLoad: (context) => {
      const resolved = shouldLoadFromResolvedCapability(context, 'themes');
      if (resolved !== null) return resolved;
      return routeMatches(context, pluginManifestById.themes)
        || hasLegacyInstalledFeature(context, 'themes');
    },
    load: async () => {
      const { registerThemesPlugin } = await import('../plugins/themes/register');
      await registerThemesPlugin();
    },
  },
  {
    id: 'timetable',
    label: 'Timetable',
    featureFlags: ['timetable'],
    routePatterns: [/^\/timetable(?:\/|$)/],
    navigationSlots: [
      'admin.primary.afterDashboard',
      'instructor.primary.afterDashboard',
    ],
    shouldLoad: shouldLoadTimetable,
    load: async () => {
      const { registerTimetablePlugin } = await import('../plugins/timetable/register');
      await registerTimetablePlugin();
    },
  },
];

export const pluginManifestById = Object.fromEntries(
  pluginManifest.map((entry) => [entry.id, entry]),
) as Record<PluginId, PluginManifestEntry>;

export const pluginIds = pluginManifest.map((entry) => entry.id);

export function getWorkspaceEntry(
  capabilities: RouteWorkspaceCapabilities | null | undefined,
  entries: PluginManifestEntry[] = pluginManifest,
): PluginManifestEntry['workspaceEntry'] | null {
  if (!capabilities) return null;
  return entries.find((entry) => {
    const candidate = entry.workspaceEntry;
    return candidate
      && capabilities.workspace_mode === candidate.mode
      && (capabilities.product_capabilities?.[candidate.requiredCapability]
        ?? capabilities.effective_capabilities?.[candidate.requiredCapability])?.enabled === true
      && candidate.requiredPermissions.every((key) => capabilities.authorization?.permission_keys?.includes(key));
  })?.workspaceEntry ?? null;
}

export function getWorkspaceModeEntries(mode: string, entries: PluginManifestEntry[] = pluginManifest): PluginManifestEntry[] {
  return entries.filter((entry) => entry.workspaceEntry?.mode === mode);
}

export function isPluginWorkspaceMode(mode: string | null | undefined): boolean {
  return Boolean(mode && getWorkspaceModeEntries(mode).length > 0);
}

export function getRequiredPluginIdsForPath(pathname: string): PluginId[] {
  return pluginManifest
    .filter((entry) => entry.routePatterns.some((pattern) => pattern.test(pathname)))
    .map((entry) => entry.id);
}

export function selectPluginManifestEntries(
  context: PluginLoadContext,
  entries: PluginManifestEntry[] = pluginManifest,
): PluginManifestEntry[] {
  return entries.filter((entry) => entry.shouldLoad(context));
}
