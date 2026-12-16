// ============================================================================
// app/core/hooks/useModalState.ts
// ============================================================================

import { useState } from 'react';

interface UseModalStateReturn<T> {
    target: T | null;
    isOpen: boolean;
    open: (target: T) => void;
    close: () => void;
}

export function useModalState<T>(): UseModalStateReturn<T> {
    const [target, setTarget] = useState<T | null>(null);

    return {
        target,
        isOpen: target !== null,
        open: (t: T) => setTarget(t),
        close: () => setTarget(null),
    };
}
