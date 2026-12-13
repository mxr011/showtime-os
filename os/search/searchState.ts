"use client";
/** Whether the system search is open, and with what initial query. Tiny store, no reducer needed. */
import { useSyncExternalStore } from "react";

type S = { open: boolean; query: string; seq: number };
let state: S = { open: false, query: "", seq: 0 };
const listeners = new Set<() => void>();
const set = (s: S) => {
  state = s;
  listeners.forEach((l) => l());
};

export const openSearch = (query = "") => set({ open: true, query, seq: state.seq + 1 });
export const closeSearch = () => state.open && set({ ...state, open: false });
export const toggleSearch = () => (state.open ? closeSearch() : openSearch());

export function useSearchState(): S {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}
