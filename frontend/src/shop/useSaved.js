import { useState } from "react";
export const storageKey = (key, user) =>
  user ? "lkb:" + user + ":" + key : "lkb:guest:" + key;
export function useSaved(key, user = null) {
  const storage = key === "compact-grid" ? key : storageKey(key, user);
  const store = () => localStorage;
  function read() {
    try {
      const raw = store().getItem(storage) ?? (!user ? sessionStorage.getItem(storage) : null);
      const v = JSON.parse(raw || "null");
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
    set((prev) => {
      const cur = prev.storage === storage ? prev.value : read();
      const v = typeof next === "function" ? next(cur) : next;
      try {
        store().setItem(storage, JSON.stringify(v));
      } catch {}
      return { storage, value: v };
    });
  }
  return [value, write];
}
