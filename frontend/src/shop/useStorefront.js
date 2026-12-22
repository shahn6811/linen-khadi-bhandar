import { useCallback, useEffect, useRef, useState } from "react";
export function useStorefront() {
  const [model, setModel] = useState({ settings: null, products: [] });
  const [offline, setOffline] = useState(false);
  const tag = useRef(""),
    current = useRef(null);
  const refresh = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    try {
      const r = await fetch("/api/storefront", {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(12000),
        ]),
        headers: tag.current ? { "If-None-Match": tag.current } : {},
      });
      if (r.status !== 304) {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (controller.signal.aborted) return;
        setModel(data);
        tag.current = r.headers.get("ETag");
      }
      setOffline(false);
    } catch {
      if (!controller.signal.aborted) setOffline(true);
    }
  }, []);
  useEffect(() => {
    refresh();
    const tick = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    window.addEventListener("online", tick);
    return () => {
      clearInterval(timer);
      current.current?.abort();
      window.removeEventListener("focus", tick);
      window.removeEventListener("online", tick);
    };
  }, [refresh]);
  return { ...model, refresh, offline };
}
