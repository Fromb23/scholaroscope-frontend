'use client';

// ============================================================================
// app/core/components/dashboard/AdminDashboardWidgets.tsx
//
// All typed sub-components for the admin dashboard.
// No any. No API calls. Receives typed props only.
// ============================================================================

import { useRouter } from 'next/navigation';
import { Inbox,ChevronRight } from 'lucide-react';
import { themeClasses } from '@/app/core/theme/themeClasses';

const dashboardCardClass = `${themeClasses.dashboardCard} p-6`;































// ── PendingApprovals ──────────────────────────────────────────────────────

interface PendingRequest {
    id: number;
    title: string;
    submitted_by_name: string;
    created_at: string;
}

interface PendingApprovalsProps {
    requests: PendingRequest[];
    loading: boolean;
    pendingCount: number;
}

export function PendingApprovals({ requests, loading, pendingCount }: PendingApprovalsProps) {
    const router = useRouter();

    return (
        <div className={dashboardCardClass}>
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl">
                        <Inbox className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-xl font-bold theme-text">Pending Approvals</h3>
                    {pendingCount > 0 && (
                        <span className="rounded-full px-2 py-1 text-xs font-bold theme-danger-surface text-[color:var(--color-danger)]">
                            {pendingCount} pending
                        </span>
                    )}
                </div>
                <button
                    onClick={() => router.push('/requests')}
                    className="flex items-center gap-1 text-sm font-semibold theme-link transition-all hover:gap-2"
                >
                    View All →
                </button>
            </div>

            <div className="space-y-3">
                {loading ? (
                    <p className="py-2 text-sm theme-subtle">Loading…</p>
                ) : requests.length === 0 ? (
                    <p className="py-2 text-sm theme-muted">No pending approvals.</p>
                ) : (
                    requests.slice(0, 5).map(req => (
                        <div
                            key={req.id}
                            onClick={() => router.push('/requests')}
                            className="flex cursor-pointer items-center justify-between rounded-xl p-4 theme-warning-surface transition-all hover:scale-[1.02] hover:shadow-md"
                        >
                            <div>
                                <p className="font-medium theme-text">{req.title}</p>
                                <p className="mt-1 text-xs theme-subtle">
                                    {req.submitted_by_name} · {new Date(req.created_at).toLocaleDateString()}
                                </p>
                            </div>
                            <ChevronRight className="w-5 h-5 text-[color:var(--color-warning)]" />
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
