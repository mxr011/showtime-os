"use client";
/**
 * Store instances and React bindings. One OS per page, so module singletons are fine
 * (the shell only renders on the client after mount).
 * Selectors must return stable references (state fields) or primitives.
 */
import { useSyncExternalStore } from "react";
import { createStore } from "./createStore";
import { initialWM, wmReducer, type WMState } from "./windows";
import { initialSystem, systemReducer, type SystemState } from "./system";

export const wm = createStore(wmReducer, initialWM());
export const sys = createStore(systemReducer, initialSystem);

export function useWM<T>(select: (s: WMState) => T): T {
  const get = () => select(wm.getState());
  return useSyncExternalStore(wm.subscribe, get, get);
}

export function useSystem<T>(select: (s: SystemState) => T): T {
  const get = () => select(sys.getState());
  return useSyncExternalStore(sys.subscribe, get, get);
}

/** Expose state for end-to-end tests and debugging (read-only use). */
if (typeof window !== "undefined") {
  (window as unknown as { __os: unknown }).__os = { wm, sys };
}
