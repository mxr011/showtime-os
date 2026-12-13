"use client";
import { useEffect, useState, type RefObject } from "react";

/** Element content size, updated by ResizeObserver. */
export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSize((s) => (Math.round(width) === s.w && Math.round(height) === s.h ? s : { w: Math.round(width), h: Math.round(height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** Move keyboard focus into an app's root once it mounts, if its window holds focus, so shortcuts work at once. */
export function useFocusOnMount(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    const win = el?.closest("[data-window-id]");
    const a = document.activeElement;
    if (el && (!a || a === document.body || (win && win.contains(a) && !el.contains(a)))) el.focus({ preventScroll: true });
  }, [ref]);
}
