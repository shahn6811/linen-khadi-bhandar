import { useEffect, useRef } from "react";
export function useDialog(dialog, busy, close) {
  const latest = useRef();
  latest.current = { busy, close };
  useEffect(() => {
    if (!dialog) return;
    const layer = document.querySelector("[role=dialog]");
    if (!layer) return;
    const before = document.activeElement;
    const controls = () =>
      Array.from(
        layer.querySelectorAll("input,select,button,textarea,summary,a[href]"),
      ).filter((e) => !e.disabled && e.getClientRects().length);
    layer.scrollTop = 0;
    layer.tabIndex = -1;
    (layer.querySelector("[autofocus],input[type=search]") || layer).focus({
      preventScroll: true,
    });
    function key(e) {
      if (e.key === "Escape" && !latest.current.busy) {
        e.preventDefault();
        latest.current.close();
      }
      if (e.key !== "Tab") return;
      const els = controls();
      if (!els.length) {
        e.preventDefault();
        return;
      }
      if (
        !els.includes(document.activeElement) ||
        document.activeElement === (e.shiftKey ? els[0] : els.at(-1))
      ) {
        e.preventDefault();
        (e.shiftKey ? els.at(-1) : els[0]).focus();
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [dialog]);
}
