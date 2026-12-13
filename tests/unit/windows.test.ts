import { test } from "node:test";
import assert from "node:assert/strict";
import { clampBounds, initialWM, topVisible, wmReducer, type OpenSpec, type WMAction, type WMState } from "../../os/store/windows.ts";
import { resizeBounds, unmaximizeUnderPointer } from "../../os/window/gestures.ts";

const AREA = { x: 0, y: 28, w: 1440, h: 800 };
const spec = (appId: string, extra: Partial<OpenSpec> = {}): OpenSpec => ({
  appId, title: appId, size: { w: 600, h: 400 }, minSize: { w: 300, h: 200 }, ...extra,
});
const run = (s: WMState, ...actions: WMAction[]) => actions.reduce(wmReducer, s);
const base = () => initialWM(AREA);

test("open creates a focused window on top, inside the work area", () => {
  const s = run(base(), { type: "open", spec: spec("a") });
  assert.deepEqual(s.order, ["w1"]);
  assert.equal(s.focusedId, "w1");
  const b = s.windows.w1.bounds;
  assert.ok(b.x >= AREA.x - b.w && b.y >= AREA.y && b.y + 32 <= AREA.y + AREA.h);
});

test("several windows cascade and the newest is focused", () => {
  const s = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") }, { type: "open", spec: spec("c") });
  assert.deepEqual(s.order, ["w1", "w2", "w3"]);
  assert.equal(s.focusedId, "w3");
  assert.notEqual(s.windows.w1.bounds.x, s.windows.w2.bounds.x);
});

test("single-instance apps focus the existing window instead of opening another", () => {
  const s = run(base(), { type: "open", spec: spec("a", { singleInstance: true }) }, { type: "open", spec: spec("b") }, { type: "open", spec: spec("a", { singleInstance: true }) });
  assert.equal(s.order.length, 2);
  assert.equal(s.focusedId, "w1");
  assert.deepEqual(s.order, ["w2", "w1"]);
});

test("focus raises a window to the top", () => {
  const s = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") }, { type: "focus", id: "w1" });
  assert.deepEqual(s.order, ["w2", "w1"]);
  assert.equal(s.focusedId, "w1");
});

test("close removes the window and focuses the next visible one", () => {
  const s = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") }, { type: "close", id: "w2" });
  assert.deepEqual(s.order, ["w1"]);
  assert.equal(s.focusedId, "w1");
  assert.equal(s.windows.w2, undefined);
});

test("minimise keeps the window (state survives) and moves focus; restore brings it back on top", () => {
  let s = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") }, { type: "minimize", id: "w2" });
  assert.equal(s.windows.w2.minimized, true);
  assert.equal(s.focusedId, "w1");
  s = wmReducer(s, { type: "restore", id: "w2" });
  assert.equal(s.windows.w2.minimized, false);
  assert.equal(s.focusedId, "w2");
  assert.equal(s.order.at(-1), "w2");
});

test("maximise keeps restore bounds and toggles back", () => {
  let s = run(base(), { type: "open", spec: spec("a") });
  const before = s.windows.w1.bounds;
  s = wmReducer(s, { type: "toggleMaximize", id: "w1" });
  assert.equal(s.windows.w1.maximized, true);
  assert.deepEqual(s.windows.w1.bounds, before);
  s = wmReducer(s, { type: "toggleMaximize", id: "w1" });
  assert.equal(s.windows.w1.maximized, false);
});

test("setBounds clamps size to the minimum and keeps the title bar reachable", () => {
  const s = run(base(), { type: "open", spec: spec("a") }, { type: "setBounds", id: "w1", bounds: { x: 5000, y: -400, w: 10, h: 10 } });
  const b = s.windows.w1.bounds;
  assert.equal(b.w, 300);
  assert.equal(b.h, 200);
  assert.equal(b.y, AREA.y);
  assert.ok(b.x <= AREA.x + AREA.w - 96);
});

test("a smaller work area clamps every window back on screen", () => {
  let s = run(base(), { type: "open", spec: spec("a") }, { type: "setBounds", id: "w1", bounds: { x: 1300, y: 700, w: 600, h: 400 } });
  s = wmReducer(s, { type: "setArea", area: { x: 0, y: 28, w: 800, h: 500 } });
  const b = s.windows.w1.bounds;
  assert.ok(b.x <= 800 - 96 && b.y <= 28 + 500 - 32);
  assert.ok(b.w <= 800 && b.h <= 500);
});

test("cycle moves focus through visible windows", () => {
  let s = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") }, { type: "open", spec: spec("c") });
  s = wmReducer(s, { type: "cycle", dir: 1 });
  assert.equal(s.focusedId, "w2");
  s = wmReducer(s, { type: "cycle", dir: -1 });
  assert.equal(s.focusedId, "w3");
});

test("dock activation: open, then minimise when focused, then restore", () => {
  let s = wmReducer(base(), { type: "activateApp", spec: spec("a") });
  assert.equal(s.order.length, 1);
  s = wmReducer(s, { type: "activateApp", spec: spec("a") });
  assert.equal(s.windows.w1.minimized, true);
  s = wmReducer(s, { type: "activateApp", spec: spec("a") });
  assert.equal(s.windows.w1.minimized, false);
  assert.equal(s.focusedId, "w1");
});

test("minimiseAll hides everything; topVisible is then null", () => {
  const s = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") }, { type: "minimizeAll" });
  assert.equal(s.focusedId, null);
  assert.equal(topVisible(s), null);
});

test("hydrate restores windows and continues numbering", () => {
  const saved = run(base(), { type: "open", spec: spec("a") }, { type: "open", spec: spec("b") });
  const s = run(base(), { type: "hydrate", windows: saved.order.map((id) => saved.windows[id]), focusedId: "w2" }, { type: "open", spec: spec("c") });
  assert.deepEqual(s.order, ["w1", "w2", "w3"]);
});

test("unchanged actions return the same state object (no needless renders)", () => {
  const s = run(base(), { type: "open", spec: spec("a") });
  assert.equal(wmReducer(s, { type: "focus", id: "w1" }), s);
  assert.equal(wmReducer(s, { type: "setArea", area: AREA }), s);
  assert.equal(wmReducer(s, { type: "close", id: "nope" }), s);
});

test("clampBounds never exceeds the area", () => {
  const b = clampBounds({ x: 0, y: 0, w: 4000, h: 4000 }, { w: 300, h: 200 }, AREA);
  assert.equal(b.w, AREA.w);
  assert.equal(b.h, AREA.h);
});

test("resize from each edge honours minimum size and area", () => {
  const start = { x: 100, y: 100, w: 600, h: 400 };
  const min = { w: 300, h: 200 };
  assert.deepEqual(resizeBounds(start, "se", 50, 30, min, AREA), { x: 100, y: 100, w: 650, h: 430 });
  assert.deepEqual(resizeBounds(start, "w", 500, 0, min, AREA), { x: 400, y: 100, w: 300, h: 400 });
  assert.deepEqual(resizeBounds(start, "n", 0, -500, min, AREA), { x: 100, y: 28, w: 600, h: 472 });
  assert.equal(resizeBounds(start, "e", 5000, 0, min, AREA).w, AREA.w - 100);
});

test("dragging a maximised window restores it under the pointer", () => {
  const b = unmaximizeUnderPointer({ x: 0, y: 0, w: 600, h: 400 }, AREA, 720, 40);
  assert.equal(b.w, 600);
  assert.equal(b.x, 720 - 300);
});

test("a single-instance app reuses its window and switches to the requested document", () => {
  const spec = { appId: "music", title: "Music", size: { w: 400, h: 300 }, minSize: { w: 200, h: 100 }, singleInstance: true };
  let s = wmReducer({ ...initialWM(), area: { x: 0, y: 28, w: 1200, h: 800 } }, { type: "open", spec });
  s = wmReducer(s, { type: "open", spec: { ...spec, docId: "a" } });
  assert.equal(s.order.length, 1);
  assert.equal(s.windows[s.order[0]].docId, "a");
  s = wmReducer(s, { type: "open", spec });
  assert.equal(s.windows[s.order[0]].docId, "a");
});

test("a new window opens fully inside the work area, even when it is as wide as the screen", () => {
  const spec = { appId: "x", title: "X", size: { w: 1600, h: 1000 }, minSize: { w: 200, h: 100 }, singleInstance: false };
  let s = { ...initialWM(), area: { x: 0, y: 34, w: 1440, h: 782 } };
  for (let i = 0; i < 4; i++) s = wmReducer(s, { type: "open", spec });
  for (const id of s.order) {
    const b = s.windows[id].bounds;
    assert.ok(b.x >= 0 && b.x + b.w <= 1440 && b.y >= 34 && b.y + b.h <= 34 + 782, JSON.stringify(b));
  }
});
