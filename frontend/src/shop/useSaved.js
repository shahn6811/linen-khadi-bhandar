import { useState } from "react";
export const storageKey = (key, user) =>
  user ? "lkb:" + user + ":" + key : "lkb:guest:" + key;
export function useSaved(key, user = null) {
  const storage = key === "compact-grid" ? key : storageKey(key, user);
  const store = () =>
    user || key === "compact-grid" ? localStorage : sessionStorage;
  function read() {
    try {
      const v = JSON.parse(store().getItem(storage) || "null");
      if (key === "compact-grid") return v === true;
      if (key === "last-order") return typeof v?.id === "string" ? v : {};
      if (Array.isArray(v))
        return v.filter((x) =>
          key === "bag"
            ? typeof x?.id === "string" &&
              typeof x.option === "string" &&
              Number.isInteger(x.qty) &&
              x.qty > 0
            : typeof x === "string",
        );
    } catch {}
    return key === "last-order" ? {} : key === "compact-grid" ? false : [];
  }
  const [saved, set] = useState(() => ({ storage, value: read() }));
  const value = saved.storage === storage ? saved.value : read();
  if (saved.storage !== storage) set({ storage, value });
  function write(next) {
    const v = typeof next === "function" ? next(value) : next;
    try {
      store().setItem(storage, JSON.stringify(v));
    } catch {}
    set({ storage, value: v });
  }
  return [value, write];
}
