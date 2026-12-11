// ============================================================================
// app/context/OrganizationContext.tsx
// Provides an explicit organization ID to child components when a workspace
// surface needs to override the active organization context.
// ============================================================================

'use client';

import { createContext,useContext } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { resolveScopedOrganizationId } from '@/app/core/lib/organizationScope';

interface OrganizationContextType {
    organizationId: number | null;
}

// Create context with default null value
const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);



export function useOrganizationContext() {
    const context = useContext(OrganizationContext);
    const { activeOrg } = useAuth();
    const organizationId = resolveScopedOrganizationId(
        context?.organizationId,
        activeOrg?.id ?? null,
    );

    return { organizationId };
}
