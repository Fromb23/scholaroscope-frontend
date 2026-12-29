'use client';

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';

import { formatDocumentTitle, getPageIdentityRevision, resolvePageIdentity, subscribePageIdentityRoutes } from './pageIdentity';

interface PageTitleContextValue {
  setTitleOverride: (title: string | null) => void;
}

interface PathScopedTitleOverride {
  pathname: string;
  title: string;
}

const PageTitleContext = createContext<PageTitleContextValue | null>(null);

export function PageTitleProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useSyncExternalStore(subscribePageIdentityRoutes, getPageIdentityRevision, getPageIdentityRevision);
  const [titleOverride, setPathScopedTitleOverride] = useState<PathScopedTitleOverride | null>(
    null,
  );

  const fallbackTitle = resolvePageIdentity(pathname).displayLabel;
  const activeTitleOverride = titleOverride?.pathname === pathname ? titleOverride.title : null;
  const documentTitle = formatDocumentTitle(activeTitleOverride ?? fallbackTitle);

  useEffect(() => {
    const restoreTitle = () => {
      if (document.title !== documentTitle) document.title = documentTitle;
    };
    restoreTitle();
    // Next metadata can replace the title after a same-path query navigation.
    if (typeof MutationObserver === 'undefined' || !document.head) return;
    const observer = new MutationObserver(restoreTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [documentTitle]);

  const value = useMemo<PageTitleContextValue>(
    () => ({
      setTitleOverride: (title) => {
        setPathScopedTitleOverride((current) => {
          if (title) return { pathname, title };
          return current?.pathname === pathname ? null : current;
        });
      },
    }),
    [pathname],
  );

  return <PageTitleContext.Provider value={value}>{children}</PageTitleContext.Provider>;
}

export function useSemanticPageTitle(title: string | null | undefined): void {
  const context = useContext(PageTitleContext);
  const normalized = title?.trim() || null;

  useEffect(() => {
    if (!context) return undefined;
    context.setTitleOverride(normalized);
    return () => {
      context.setTitleOverride(null);
    };
  }, [context, normalized]);
}
