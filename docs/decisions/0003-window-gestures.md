# ADR 0003: Window drag and resize outside React

Date: 2026-12-13 · Status: accepted

## Decision
Drag and resize use Pointer Events with pointer capture. During the gesture the window element's `transform`, `width` and `height` are written directly; the final bounds are dispatched once on release, where the reducer clamps them. Maximise/restore animate with a short CSS transition; drags never animate.

## Why
React re-rendering per pointer move makes windows lag behind the pointer once several apps are open. Direct style writes keep gestures at display rate with zero renders, while the store stays the single source of truth between gestures.

## Consequences
Geometry lives in pure functions (`os/window/gestures.ts`) so it is unit-testable. End-to-end tests read committed bounds from `data-bounds`.
