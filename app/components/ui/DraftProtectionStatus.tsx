'use client';

type DraftStorageState =
  | 'loading'
  | 'idle'
  | 'saving'
  | 'saved'
  | 'conflict'
  | 'unavailable'
  | 'limit-reached';

interface DraftProtectionStatusProps {
  state: DraftStorageState;
  hasChanges: boolean;
  hasConflicts: boolean;
  message?: string | null;
  onDiscard?: () => void;
  onKeepLocal?: () => void;
}

export function DraftProtectionStatus({
  state,
  hasChanges,
  hasConflicts,
  message,
  onDiscard,
  onKeepLocal,
}: DraftProtectionStatusProps) {
  if (!hasChanges && state !== 'unavailable' && state !== 'limit-reached') return null;

  const storageConflict = state === 'conflict';
  const conflict = hasConflicts || storageConflict;
  const unavailable = state === 'unavailable' || state === 'limit-reached';
  const label = storageConflict
    ? 'A newer device draft exists in another tab. Reload this page to review it; this tab cannot overwrite it.'
    : hasConflicts
    ? 'Draft needs attention before it can overwrite changed school records.'
    : unavailable
      ? (message ?? 'Local draft protection is unavailable. You can still save directly to school records.')
      : state === 'saving' || state === 'loading'
        ? 'Saving draft on this device…'
        : 'Draft saved on this device — not yet saved to school records.';

  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
      conflict || unavailable
        ? 'border-amber-300 bg-amber-50 text-amber-900'
        : 'border-blue-200 bg-blue-50 text-blue-800'
    }`} role="status">
      <span>{label}</span>
      <span className="flex gap-3">
        {hasConflicts && !storageConflict && onKeepLocal ? (
          <button
            type="button"
            className="font-medium underline underline-offset-2"
            onClick={() => {
              if (window.confirm('Use your draft values over the changed school-record values? Removed or ineligible rows will stay blocked.')) onKeepLocal();
            }}
          >
            Use my draft
          </button>
        ) : null}
        {hasChanges && onDiscard ? (
          <button
            type="button"
            className="font-medium underline underline-offset-2"
            onClick={() => {
              if (window.confirm('Discard this device draft? This cannot be undone.')) onDiscard();
            }}
          >
            Discard draft
          </button>
        ) : null}
      </span>
    </div>
  );
}
