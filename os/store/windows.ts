/**
 * Window manager state. A pure reducer (unit-tested in tests/unit/windows.test.ts);
 * React binds to it through os/store/hooks.ts.
 *
 * - `order` is the stacking order, bottom → top. Focus = move to the top. No ever-growing z-index.
 * - Minimised windows stay in state (and stay mounted), so app state survives.
 * - Maximised windows render at `area` (the work area between system bar and dock);
 *   `bounds` keeps the restore size.
 * - Bounds are clamped whenever the work area changes, so a window can never be lost off-screen.
 */
export type Bounds = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

export type Win = {
  id: string;
  appId: string;
  title: string;
  docId?: string;
  bounds: Bounds;
  minSize: Size;
  maximized: boolean;
  minimized: boolean;
};

export type WMState = {
  windows: Record<string, Win>;
  order: string[];
  focusedId: string | null;
  seq: number;
  area: Bounds;
};

export type OpenSpec = {
  appId: string;
  title: string;
  docId?: string;
  size: Size;
  minSize: Size;
  /** reuse an existing window of this app (and docId) instead of opening another */
  singleInstance?: boolean;
  maximized?: boolean;
};

export type WMAction =
  | { type: "open"; spec: OpenSpec }
  | { type: "close"; id: string }
  | { type: "focus"; id: string }
  | { type: "minimize"; id: string }
  | { type: "restore"; id: string }
  | { type: "toggleMaximize"; id: string }
  | { type: "setBounds"; id: string; bounds: Bounds }
  | { type: "setTitle"; id: string; title: string }
  | { type: "setArea"; area: Bounds }
  | { type: "cycle"; dir: 1 | -1 }
  | { type: "activateApp"; spec: OpenSpec }
  | { type: "minimizeAll" }
  | { type: "closeAll" }
  | { type: "hydrate"; windows: Win[]; focusedId: string | null };

/** Keep at least this much of a window's title bar reachable. */
export const GRAB = 96;
export const TITLEBAR = 32;
const CASCADE = 28;

export const initialWM = (area: Bounds = { x: 0, y: 0, w: 1280, h: 800 }): WMState => ({
  windows: {},
  order: [],
  focusedId: null,
  seq: 0,
  area,
});

export function clampBounds(b: Bounds, min: Size, area: Bounds): Bounds {
  const w = Math.max(Math.min(min.w, area.w), Math.min(b.w, area.w));
  const h = Math.max(Math.min(min.h, area.h), Math.min(b.h, area.h));
  const x = Math.min(Math.max(b.x, area.x - w + GRAB), area.x + area.w - GRAB);
  const y = Math.min(Math.max(b.y, area.y), area.y + area.h - TITLEBAR);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** What a window occupies on screen right now. */
export const effectiveBounds = (win: Win, area: Bounds): Bounds => (win.maximized ? area : win.bounds);

/** Topmost window that is not minimised. */
export function topVisible(s: Pick<WMState, "order" | "windows">, except?: string): string | null {
  for (let i = s.order.length - 1; i >= 0; i--) {
    const id = s.order[i];
    if (id !== except && !s.windows[id].minimized) return id;
  }
  return null;
}

const raise = (order: string[], id: string) => [...order.filter((x) => x !== id), id];
const put = (s: WMState, win: Win): WMState => ({ ...s, windows: { ...s.windows, [win.id]: win } });

function open(s: WMState, spec: OpenSpec): WMState {
  if (spec.singleInstance) {
    // one window per app: bring it forward, and point it at the requested document (the view remounts on a new docId)
    const existing = [...s.order].reverse().find((id) => s.windows[id].appId === spec.appId);
    if (existing) {
      const win = s.windows[existing];
      return focus(put(s, { ...win, minimized: false, docId: spec.docId ?? win.docId }), existing);
    }
  }
  const seq = s.seq + 1;
  const id = `w${seq}`;
  const n = s.order.length % 8;
  const w = Math.min(spec.size.w, s.area.w);
  const h = Math.min(spec.size.h, s.area.h);
  // cascade around the centre, but a new window always opens fully inside the work area
  const x = Math.min(Math.max(s.area.x, s.area.x + (s.area.w - w) / 2 + (n - 2) * CASCADE), s.area.x + s.area.w - w);
  const y = Math.min(s.area.y + Math.max(0, (s.area.h - h) / 2 - 2 * CASCADE) + n * CASCADE, s.area.y + s.area.h - h);
  const win: Win = {
    id,
    appId: spec.appId,
    title: spec.title,
    docId: spec.docId,
    minSize: spec.minSize,
    bounds: clampBounds({ x, y, w, h }, spec.minSize, s.area),
    maximized: !!spec.maximized,
    minimized: false,
  };
  return { ...put(s, win), seq, order: [...s.order, id], focusedId: id };
}

function focus(s: WMState, id: string): WMState {
  const win = s.windows[id];
  if (!win) return s;
  if (s.focusedId === id && s.order[s.order.length - 1] === id && !win.minimized) return s;
  return { ...put(s, { ...win, minimized: false }), order: raise(s.order, id), focusedId: id };
}

export function wmReducer(s: WMState, a: WMAction): WMState {
  switch (a.type) {
    case "open":
      return open(s, a.spec);

    case "close": {
      if (!s.windows[a.id]) return s;
      const windows = { ...s.windows };
      delete windows[a.id];
      const next = { ...s, windows, order: s.order.filter((x) => x !== a.id) };
      return { ...next, focusedId: s.focusedId === a.id ? topVisible(next) : s.focusedId };
    }

    case "focus":
      return focus(s, a.id);

    case "minimize": {
      const win = s.windows[a.id];
      if (!win || win.minimized) return s;
      const next = put(s, { ...win, minimized: true });
      return { ...next, focusedId: s.focusedId === a.id ? topVisible(next) : s.focusedId };
    }

    case "restore":
      return focus(s, a.id);

    case "toggleMaximize": {
      const win = s.windows[a.id];
      if (!win) return s;
      return focus(put(s, { ...win, maximized: !win.maximized }), a.id);
    }

    case "setBounds": {
      const win = s.windows[a.id];
      if (!win) return s;
      return put(s, { ...win, maximized: false, bounds: clampBounds(a.bounds, win.minSize, s.area) });
    }

    case "setTitle": {
      const win = s.windows[a.id];
      if (!win || win.title === a.title) return s;
      return put(s, { ...win, title: a.title });
    }

    case "setArea": {
      const same = (["x", "y", "w", "h"] as const).every((k) => s.area[k] === a.area[k]);
      if (same) return s;
      const windows: Record<string, Win> = {};
      for (const id of s.order) {
        const win = s.windows[id];
        windows[id] = { ...win, bounds: clampBounds(win.bounds, win.minSize, a.area) };
      }
      return { ...s, area: a.area, windows };
    }

    case "cycle": {
      const visible = s.order.filter((id) => !s.windows[id].minimized);
      if (visible.length < 2) return s;
      // forward: send the top window to the back, focusing the one beneath; backward: raise the bottom one
      if (a.dir === 1) {
        const top = visible[visible.length - 1];
        const order = [top, ...s.order.filter((x) => x !== top)];
        return { ...s, order, focusedId: topVisible({ order, windows: s.windows }) };
      }
      return focus(s, visible[0]);
    }

    case "activateApp": {
      // Dock semantics: not running → open. Focused on top → minimise. Otherwise → restore and focus.
      const ids = s.order.filter((id) => s.windows[id].appId === a.spec.appId);
      if (ids.length === 0) return open(s, a.spec);
      const topOfApp = ids[ids.length - 1];
      const win = s.windows[topOfApp];
      if (s.focusedId === topOfApp && !win.minimized) return wmReducer(s, { type: "minimize", id: topOfApp });
      return focus(s, topOfApp);
    }

    case "minimizeAll": {
      if (s.order.every((id) => s.windows[id].minimized)) return s;
      const windows: Record<string, Win> = {};
      for (const id of s.order) windows[id] = { ...s.windows[id], minimized: true };
      return { ...s, windows, focusedId: null };
    }

    case "closeAll":
      return { ...s, windows: {}, order: [], focusedId: null };

    case "hydrate": {
      if (!a.windows.length) return s;
      const windows: Record<string, Win> = {};
      let seq = s.seq;
      for (const w of a.windows) {
        windows[w.id] = { ...w, bounds: clampBounds(w.bounds, w.minSize, s.area) };
        seq = Math.max(seq, Number(w.id.slice(1)) || 0);
      }
      const order = a.windows.map((w) => w.id);
      const focusedId = a.focusedId && windows[a.focusedId] && !windows[a.focusedId].minimized ? a.focusedId : topVisible({ order, windows });
      return { ...s, windows, order, seq, focusedId };
    }
  }
}
