import { useEffect, useMemo, useState } from 'react';

export interface NavigateOptions {
  scroll?: boolean;
  replace?: boolean;
}

export interface AppRouterInstance {
  push: (href: string, options?: NavigateOptions) => void;
  replace: (href: string, options?: NavigateOptions) => void;
  back: () => void;
  forward: () => void;
  refresh: () => void;
  prefetch: (href: string) => void;
}

const listeners = new Set<() => void>();
let popstateBound = false;

function ensurePopstateListener() {
  if (popstateBound || typeof window === 'undefined') return;
  popstateBound = true;
  window.addEventListener('popstate', () => {
    listeners.forEach((fn) => fn());
  });
}

function subscribeRoute(listener: () => void): () => void {
  ensurePopstateListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyRouteChange() {
  listeners.forEach((fn) => fn());
}

export function isInternalHref(href: string): boolean {
  if (!href) return false;
  if (href.startsWith('#')) return false;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(href)) {
    // Allow same-origin http(s) URLs
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(href)) {
      try {
        const u = new URL(href);
        return u.origin === window.location.origin;
      } catch {
        return false;
      }
    }
    return false;
  }
  return href.startsWith('/');
}

export function navigate(href: string, options: NavigateOptions = {}) {
  if (typeof window === 'undefined') return;

  if (!isInternalHref(href)) {
    if (options.replace) window.location.replace(href);
    else window.location.assign(href);
    return;
  }

  const target = new URL(href, window.location.origin);
  const nextUrl = `${target.pathname}${target.search}${target.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const pathnameChanged = target.pathname !== window.location.pathname;

  if (nextUrl === currentUrl) {
    if (options.scroll !== false && !target.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    return;
  }

  if (options.replace) {
    window.history.replaceState(null, '', nextUrl);
  } else {
    window.history.pushState(null, '', nextUrl);
  }

  notifyRouteChange();

  if (options.scroll !== false) {
    if (target.hash) {
      const el = document.getElementById(target.hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'auto' });
        return;
      }
    }
    if (pathnameChanged) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }
}

export function useRouter(): AppRouterInstance {
  return useMemo(
    () => ({
      push: (href: string, options?: NavigateOptions) =>
        navigate(href, { ...options, replace: false }),
      replace: (href: string, options?: NavigateOptions) =>
        navigate(href, { ...options, replace: true }),
      back: () => {
        if (typeof window !== 'undefined') window.history.back();
      },
      forward: () => {
        if (typeof window !== 'undefined') window.history.forward();
      },
      refresh: () => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('nl:route-refresh'));
          notifyRouteChange();
        }
      },
      prefetch: () => {
        // Already bundled for instant SPA switching
      }
    }),
    []
  );
}

export function usePathname(): string {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    sync();
    return subscribeRoute(sync);
  }, []);

  return pathname;
}

export function useSearchParams(): URLSearchParams {
  const [search, setSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );

  useEffect(() => {
    const sync = () => setSearch(window.location.search);
    sync();
    return subscribeRoute(sync);
  }, []);

  return useMemo(() => new URLSearchParams(search), [search]);
}

export function useParams<
  T extends Record<string, string | string[]> = Record<string, string>
>(): T {
  const pathname = usePathname();
  return useMemo(() => {
    const caseMatch = pathname.match(/^\/cases\/([^/?#]+)/);
    if (caseMatch && caseMatch[1] && caseMatch[1] !== 'new') {
      return { id: decodeURIComponent(caseMatch[1]) } as unknown as T;
    }
    return {} as T;
  }, [pathname]);
}

export function redirect(url: string): never {
  if (typeof window !== 'undefined') {
    navigate(url, { replace: true });
  }
  throw new Error(`REDIRECT:${url}`);
}
