# ADR 0002: A small external store instead of a state library

Date: 2026-12-13 · Status: accepted

## Context
The window manager needs global state (windows, focus, stacking, work area) that many components read, with frequent updates during gestures. Options: React context + useReducer, Zustand/Redux, or a custom external store.

## Decision
`os/store/createStore.ts` (about 30 lines) + pure reducers (`windows.ts`, `system.ts`), bound with `useSyncExternalStore` and selectors (`useWM`, `useSystem`).

## Consequences
- No dependency; reducers are pure and unit-tested with `node:test`.
- Each component re-renders only when its selected slice changes (a window subscribes to its own record).
- Selectors must return stable references or primitives (returning a new array/object each call would loop).
- Pointer gestures bypass the store entirely until release (ADR 0003).
