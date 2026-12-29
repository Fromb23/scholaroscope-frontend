'use client';

import { createElement, Suspense } from 'react';
import { getPluginPageRoute } from '@/app/core/registry/pluginRoutes';
import { PermissionResolvingState } from '@/app/components/ui/loading';

export function PluginRouteRenderer({ routeKey }: { routeKey: string }) {
  const Page = getPluginPageRoute(routeKey);
  if (!Page) return <div role="alert">This plugin page is unavailable.</div>;
  return <Suspense fallback={<PermissionResolvingState message="Loading plugin page..." />}>
    {createElement(Page)}
  </Suspense>;
}
