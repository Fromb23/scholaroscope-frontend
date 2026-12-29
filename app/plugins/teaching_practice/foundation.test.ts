import { describe, expect, it } from 'vitest';
import { selectPluginManifestEntries } from '@/app/plugins/manifest';
import { routeAllowedForContext } from '@/app/utils/routeAccess';
import './routeAccess';
import type { WorkspaceCapabilities } from '@/app/core/types/auth';

const capabilities = {
  workspace_mode: 'ADMISSION_ONLY', workspace_behavior: 'ADMISSION_ONLY',
  product_capabilities: { teaching_practice: { enabled: true } },
  authorization: { permission_keys: ['teaching_practice.lobby.view'] },
} as unknown as WorkspaceCapabilities;

describe('Teaching Practice admission workspace', () => {
  it('loads only with explicit entitlement and denies ordinary school routes', () => {
    const context = { capabilities, curriculumTypes: [], enabledFeatures: [], pathname: '/teaching-practice' };
    expect(selectPluginManifestEntries(context).some((entry) => entry.id === 'teaching_practice')).toBe(true);
    expect(selectPluginManifestEntries({ ...context, capabilities: { ...capabilities, product_capabilities: {} } })
      .some((entry) => entry.id === 'teaching_practice')).toBe(false);
    expect(routeAllowedForContext('/teaching-practice', { capabilities, operatingContext: null })).toBe(true);
    expect(routeAllowedForContext('/academic/years', { capabilities, operatingContext: null })).toBe(false);
    expect(routeAllowedForContext('/dashboard/admin', { capabilities, operatingContext: null })).toBe(false);
    expect(routeAllowedForContext('/teaching-practice', { capabilities: {
      ...capabilities,
      product_capabilities: { teaching_practice: { enabled: false } },
      effective_capabilities: { teaching_practice: { enabled: true } },
    }, operatingContext: null })).toBe(false);
  });
});
