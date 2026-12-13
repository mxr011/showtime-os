/**
 * Persistence. Pure parse/serialise functions (unit-tested) plus thin storage helpers.
 *
 * - Preferences (localStorage, survive visits): has-booted, identity, wallpaper, sound, volume,
 *   and the Recycle Bin (ids of archive files the visitor deleted; restorable).
 * - Session (sessionStorage, this tab only): open windows, so a reload restores the desktop
 *   but a new visit starts clean.
 * Keys are versioned; anything unreadable falls back to defaults.
 */
import { DEFAULT_IDENTITY, isIdentity, type IdentityId } from "./identity.ts";
import type { Win } from "./store/windows.ts";

export const PREFS_KEY = "os:prefs:v1";
export const SESSION_KEY = "os:session:v1";

export const LAYOUTS = ["classic", "taskbar"] as const;
export type Layout = (typeof LAYOUTS)[number];

export type Prefs = {
  booted: boolean;
  identity: IdentityId;
  wallpaper: string;
  sound: boolean;
  volume: number; // 0..1
  /** "taskbar": Windows-style bottom bar with Start (Marlon chose it, 13 Dec 2026). "classic": the earlier top bar plus dock, kept for comparison via ?layout=classic */
  layout: Layout;
  /** archive file ids in the Recycle Bin, most recent last */
  trash: string[];
  /** ids removed by emptying the bin: hidden until the computer is reset */
  purged: string[];
};

export const DEFAULT_PREFS: Prefs = { booted: false, identity: DEFAULT_IDENTITY, wallpaper: "", sound: true, volume: 0.7, layout: "taskbar", trash: [], purged: [] };

const ids = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(-500) : []);

export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    const d = JSON.parse(raw) as Partial<Prefs>;
    return {
      booted: d.booted === true,
      identity: isIdentity(d.identity) ? d.identity : DEFAULT_PREFS.identity,
      wallpaper: typeof d.wallpaper === "string" ? d.wallpaper : DEFAULT_PREFS.wallpaper,
      sound: typeof d.sound === "boolean" ? d.sound : DEFAULT_PREFS.sound,
      volume: typeof d.volume === "number" && d.volume >= 0 && d.volume <= 1 ? d.volume : DEFAULT_PREFS.volume,
      layout: (LAYOUTS as readonly string[]).includes(d.layout as string) ? (d.layout as Layout) : DEFAULT_PREFS.layout,
      trash: ids(d.trash),
      purged: ids(d.purged),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export type Session = { windows: Win[]; focusedId: string | null };

export function parseSession(raw: string | null, knownApps: (id: string) => boolean): Session | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Session;
    if (!Array.isArray(d.windows)) return null;
    const ok = (w: Win) =>
      w && typeof w.id === "string" && /^w\d+$/.test(w.id) && knownApps(w.appId) && typeof w.title === "string" &&
      ["x", "y", "w", "h"].every((k) => typeof (w.bounds as Record<string, unknown>)?.[k] === "number");
    const windows = d.windows.filter(ok).map((w) => ({ ...w, maximized: !!w.maximized, minimized: !!w.minimized }));
    return { windows, focusedId: typeof d.focusedId === "string" ? d.focusedId : null };
  } catch {
    return null;
  }
}

/* -------- storage helpers (browser only; private mode or blocked storage fails silently) */

export function readPrefs(): Prefs {
  try { return parsePrefs(localStorage.getItem(PREFS_KEY)); } catch { return { ...DEFAULT_PREFS }; }
}

export function writePrefs(p: Prefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}

export function readSession(knownApps: (id: string) => boolean): Session | null {
  try { return parseSession(sessionStorage.getItem(SESSION_KEY), knownApps); } catch { return null; }
}

export function writeSession(s: Session) {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}
