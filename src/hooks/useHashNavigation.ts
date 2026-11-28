import { useCallback, useEffect, useState } from 'react';
import { formatHashForPage, parsePageFromHash, type AppPage } from '../utils/navigation';

/** Prefers instant scrolling for users who ask the OS to reduce motion. */
function scrollBehavior(): ScrollBehavior {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

/**
 * Hash-based page routing (`#overview`, `#monitor`, ...). Keeps browser
 * back/forward in sync and returns a `navigate` function for in-app links.
 */
export function useHashNavigation(): [AppPage, (page: AppPage) => void] {
  const [activePage, setActivePage] = useState<AppPage>(() =>
    typeof window !== 'undefined' ? parsePageFromHash(window.location.hash) : 'overview'
  );

  useEffect(() => {
    const handleHashChange = () => setActivePage(parsePageFromHash(window.location.hash));
    window.addEventListener('hashchange', handleHashChange);
    // pushState does not fire hashchange, but back/forward fires popstate.
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  const navigate = useCallback((page: AppPage) => {
    setActivePage(page);
    const targetHash = formatHashForPage(page);
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, []);

  return [activePage, navigate];
}
