'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { PermissionResolvingState } from '@/app/components/ui/loading';
import { useAuth } from '@/app/context/AuthContext';
import { buildLoginPath, getCurrentPath } from '@/app/core/auth/navigation';
import { redirectToPlatformConsole } from '@/app/core/auth/platformRedirect';
import { resolveWorkspaceHomeRoute } from '@/app/utils/routeAccess';

export function DashboardResolver() {
    const router = useRouter();
    const { user, activeOperatingContext, capabilities, loading } = useAuth();

    useEffect(() => {
        if (loading) return;
        if (!user) {
            router.replace(buildLoginPath(getCurrentPath()));
            return;
        }
        if (user.is_superadmin) {
            redirectToPlatformConsole('/login');
            return;
        }
        const home = resolveWorkspaceHomeRoute(capabilities, activeOperatingContext);
        if (home) router.replace(home);
    }, [activeOperatingContext, capabilities, loading, router, user]);

    if (!loading && user && !user.is_superadmin
      && !resolveWorkspaceHomeRoute(capabilities, activeOperatingContext)) {
        return <main role="alert" className="theme-app-bg flex min-h-dvh items-center justify-center p-6">
            <p className="theme-card rounded-lg border p-6">Workspace access unavailable. Ask a workspace administrator to restore your access.</p>
        </main>;
    }
    return <PermissionResolvingState fullScreen message="Preparing your workspace route..." />;
}
