import { authAPI } from '@/app/core/api/auth';
import { markExplicitLogout } from '@/app/core/auth/explicitLogout';

export const LOGOUT_REVOKE_TIMEOUT_MS = 2500;

type LocalFirstLogoutOptions = {
  markLogoutStarted?: () => void;
  clearAuthState: () => void;
  setLoading: (loading: boolean) => void;
  revokeSession?: () => Promise<void>;
  reportRevocationFailure?: (reason: 'aborted' | 'failed') => void;
  purgeLocalDrafts?: () => Promise<void>;
  reportDraftPurgeFailure?: () => void;
};

function reportRevocationFailure(reason: 'aborted' | 'failed'): void {
  console.warn(`Workspace logout revocation ${reason}; local sign-out remains complete.`);
}

export function logoutLocalFirst({
  markLogoutStarted = () => undefined,
  clearAuthState,
  setLoading,
  revokeSession = () => authAPI.logout({ timeoutMs: LOGOUT_REVOKE_TIMEOUT_MS }),
  reportRevocationFailure: reportFailure = reportRevocationFailure,
  purgeLocalDrafts = async () => undefined,
  reportDraftPurgeFailure = () => {
    console.warn('Protected classroom drafts could not be confirmed erased from this device.');
  },
}: LocalFirstLogoutOptions): Promise<void> {
  markExplicitLogout();
  markLogoutStarted();
  clearAuthState();
  setLoading(false);
  void purgeLocalDrafts().catch(reportDraftPurgeFailure);
  void revokeSession().catch((error: unknown) => {
    const aborted = Boolean(
      error
      && typeof error === 'object'
      && 'name' in error
      && (error as { name?: string }).name === 'AbortError'
    );
    reportFailure(aborted ? 'aborted' : 'failed');
  });
  return Promise.resolve();
}
