import type { WorkspaceCapabilities } from '@/app/core/types/auth';

export type PluginSettingsAction = { href: string; label: string };
type Resolver = (capabilities: WorkspaceCapabilities | null) => PluginSettingsAction | null;

const resolvers: Record<string, Resolver> = {};

export function registerPluginSettingsAction(key: string, resolver: Resolver): void {
  resolvers[key] = resolver;
}

export function getPluginSettingsAction(
  key: string,
  capabilities: WorkspaceCapabilities | null,
): PluginSettingsAction | null {
  return resolvers[key]?.(capabilities) ?? null;
}
