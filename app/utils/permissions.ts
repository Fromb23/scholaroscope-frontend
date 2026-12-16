// app/utils/permissions.ts

import type { Role, WorkspaceCapabilities } from './authorityTypes';

type User = {
    is_superadmin?: boolean;
} | null;
type CapabilityProjection = Partial<WorkspaceCapabilities> | null;

// Deprecated compatibility predicates. They are retained for presentation-only
// legacy callers and must not be used as authorization fallbacks.







// ── Route-level permission check ──────────────────────────────────────────────




// ── Feature-level checks ──────────────────────────────────────────────────────

export const canManageUsers = (
    user: User,
    _legacyRole: Role | null,
    capabilities?: CapabilityProjection,
): boolean => {
    void user;
    void _legacyRole;
    if (capabilities) return Boolean(capabilities.can_manage_staff);
    return false;
};



























type Capability =
    | 'EDIT_LEARNER'
    | 'CREATE_LEARNER'
    | 'MANAGE_ENROLLMENT';

export const hasCapability = (
    _legacyRole: Role | null,
    capability: Capability,
    capabilities?: CapabilityProjection,
): boolean => {
    void _legacyRole;
    switch (capability) {
        case 'CREATE_LEARNER':
        case 'EDIT_LEARNER':
        case 'MANAGE_ENROLLMENT':
            return Boolean(capabilities?.can_manage_learners);
        default:
            return false;
    }
};

export function hasPermission(
    capabilities: CapabilityProjection | undefined,
    permissionKey: string,
): boolean {
    return Boolean(capabilities?.authorization?.permission_keys?.includes(permissionKey));
}
