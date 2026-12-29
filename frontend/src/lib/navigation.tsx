import { useEffect, useMemo, useState } from 'react';

export interface AppRouterInstance {
  push: (href: string, options?: { scroll?: boolean }) => void;
  replace: (href: string, options?: { scroll?: boolean }) => void;
  back: () => void;
  forward: () => void;
  refresh: () => void;
  prefetch: (href: string) => void;
}

export function useRouter(): AppRouterInstance {
  return useMemo(
    () => ({
      push: (href: string) => {
        if (typeof window !== 'undefined') {
          window.location.assign(href);
        }
      },
      replace: (href: string) => {
        if (typeof window !== 'undefined') {
          window.location.replace(href);
        }
      },
      back: () => {
        if (typeof window !== 'undefined') {
          window.history.back();
        }
      },
      forward: () => {
        if (typeof window !== 'undefined') {
          window.history.forward();
        }
      },
      refresh: () => {
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      },
      prefetch: () => {
        // No-op in Astro MPA mode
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
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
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
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return useMemo(() => new URLSearchParams(search), [search]);
}

export function useParams<
  T extends Record<string, string | string[]> = Record<string, string>
>(): T {
  const pathname = usePathname();
  return useMemo(() => {
    // Support dynamic /cases/:id route
    const caseMatch = pathname.match(/^\/cases\/([^/?#]+)/);
    if (caseMatch && caseMatch[1] && caseMatch[1] !== 'new') {
      return { id: decodeURIComponent(caseMatch[1]) } as unknown as T;
    }
    return {} as T;
  }, [pathname]);
}

export function redirect(url: string): never {
  if (typeof window !== 'undefined') {
    window.location.replace(url);
  }
  throw new Error(`REDIRECT:${url}`);
}

