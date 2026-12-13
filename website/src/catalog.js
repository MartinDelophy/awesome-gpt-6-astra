import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCatalogJson } from '../shared/catalog-client.js';
import { previewPath } from '../shared/preview-version.js';

export const REPO = 'https://github.com/MartinDelophy/awesome-gpt-6-astra';
export const PAGES = import.meta.env.MODE === 'pages';
const BASE = import.meta.env.BASE_URL;
const CATALOG = PAGES ? BASE + 'data/catalog.json' : '/api/catalog';
const STORAGE = PAGES ? 'astra-catalog-pages-v1:' + location.pathname : 'astra-catalog-v1';

export function safeUrl(value) {
  try {
    const u = new URL(value);
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
function validCatalog(value) {
  return (
    value &&
    Array.isArray(value.works) &&
    value.works.every((w) => typeof w.id === 'string' && typeof w.name === 'string') &&
    value.source
  );
}
function savedCatalog() {
  try {
    const c = JSON.parse(localStorage.getItem(STORAGE));
    if (validCatalog(c)) return { ...c, source: { ...c.source, stale: true, status: 'stale' } };
  } catch {}
  return null;
}

export function useCatalog() {
  const [catalog, setCatalog] = useState(() => {
    const saved = savedCatalog();
    // Older Pages snapshots only have full-size images. Keep them for offline
    // recovery without requesting dozens of originals on a returning visit.
    if (PAGES && saved?.works.length && !('thumbnailUrl' in saved.works[0])) return null;
    return saved;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const currentCatalog = useRef(catalog);
  useEffect(() => {
    currentCatalog.current = catalog;
  }, [catalog]);
  const flight = useRef(null),
    lastAttempt = useRef(0),
    mounted = useRef(true);
  const refresh = useCallback(async () => {
    if (flight.current) return;
    const controller = new AbortController();
    flight.current = controller;
    lastAttempt.current = Date.now();
    if (mounted.current) setLoading(true);
    try {
      const data = await fetchCatalogJson(CATALOG, { signal: controller.signal });
      if (!validCatalog(data) || data.source.status === 'unavailable') throw new Error('invalid-catalog');
      if (mounted.current) {
        setCatalog((current) =>
          data.source.stale && current?.source?.lastSuccessfulAt > data.source.lastSuccessfulAt
            ? { ...current, source: { ...current.source, stale: true } }
            : data,
        );
        setError(Boolean(data.source.stale));
        if (!data.source.stale)
          try {
            localStorage.setItem(STORAGE, JSON.stringify(data));
          } catch {}
      }
    } catch {
      if (mounted.current) {
        setError(true);
        const cached = currentCatalog.current || savedCatalog();
        if (cached?.works.length) {
          setCatalog({ ...cached, source: { ...cached.source, stale: true } });
          return;
        }
        try {
          const fallback = await fetchCatalogJson(BASE + 'data/catalog-fallback.json', { timeoutMs: 5000 });
          if (mounted.current && validCatalog(fallback)) {
            setCatalog({ ...fallback, source: { ...fallback.source, stale: true, status: 'fallback' } });
          }
        } catch {}
      }
    } finally {
      flight.current = null;
      if (mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 300000);
    const onVisible = () => {
      if (!document.hidden && Date.now() - lastAttempt.current > 60000) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [refresh]);
  return { catalog, loading, error, refresh };
}

export function preview(work, small = false) {
  if (!PAGES) return previewPath(work);
  return (small && work.thumbnailUrl) || work.imageUrl || undefined;
}
