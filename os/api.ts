"use client";
/**
 * The OS's public API for apps. Apps import from here, ui/ and lib/content only:
 * never from other apps and never from OS internals.
 */
import { createContext, useContext, useEffect, useMemo, type RefObject } from "react";
import type { Catalog } from "@/lib/content/types";
import { buildArchive, withoutTrash, type FsFolder } from "@/lib/content/archive";
import { buildSearchIndex, type SearchItem } from "@/lib/content/search";
import { sys, useSystem, useWM, wm } from "./store";
import { IDENTITIES, IDENTITY_IDS, type IdentityId } from "./identity";
import { APPS, getApp, openSpec } from "./registry";
import { commands, SHORTCUTS } from "./commands";
import { PREFS_KEY, SESSION_KEY, type Prefs } from "./persistence";
import { WALLPAPERS, Wallpaper, wallpaperOrDefault } from "./desktop/Wallpaper";
import { openSearch } from "./search/searchState";
import { MediaSession } from "./media/MediaSession";
import { playEmptyBin, playNotice, playRefuse } from "./media/sounds";
import type { Notice } from "./store/system";

export type { AppProps } from "./types";

/* ---------------------------------------------------------------- content */

export const CatalogContext = createContext<Catalog | null>(null);

export function useCatalog(): Catalog {
  const c = useContext(CatalogContext);
  if (!c) throw new Error("useCatalog must be used inside the OS");
  return c;
}

/* ---------------------------------------------------------------- windows */

/** Open an app (optionally a document in it). Returns nothing: the window manager decides placement. */
export function openApp(appId: string, opts: { docId?: string; title?: string } = {}) {
  const app = getApp(appId);
  if (!app) return;
  wm.dispatch({ type: "open", spec: openSpec(app, opts.docId, opts.title) });
}

/** The calling app's own window: state plus actions. */
export function useWindow(windowId: string) {
  const win = useWM((s) => s.windows[windowId]);
  const focused = useWM((s) => s.focusedId === windowId);
  const stackIndex = useWM((s) => s.order.indexOf(windowId));
  return {
    win,
    focused,
    stackIndex,
    close: () => commands.closeWindow(windowId),
    minimize: () => wm.dispatch({ type: "minimize", id: windowId }),
    toggleMaximize: () => wm.dispatch({ type: "toggleMaximize", id: windowId }),
    setTitle: (title: string) => wm.dispatch({ type: "setTitle", id: windowId, title }),
  };
}

/* ---------------------------------------------------------- notifications */

export function notify(notice: Omit<Notice, "id">) {
  sys.dispatch({ type: "notify", notice });
}

/* ------------------------------------------------------------------ media */

/** Register a media element with the global session (one audible source at a time). */
export function useMediaElement(ref: RefObject<HTMLMediaElement | null>, opts: { background?: boolean } = {}) {
  const background = !!opts.background;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return MediaSession.register(el, { background });
  }, [ref, background]);
}

/* ----------------------------------------------------------------- system */

/** What the system knows about itself, for About This Computer. Read-only. */
export function useSystemInfo() {
  const identity = useSystem((s) => s.prefs.identity);
  const windows = useWM((s) => s.order.length);
  const id = IDENTITIES[identity];
  return {
    identity,
    name: id.name,
    version: id.version,
    build: id.build,
    tagline: id.tagline,
    apps: APPS.map((a) => ({ id: a.id, name: a.name, phase: a.phase, simulates: a.simulates })),
    openWindows: windows,
  };
}

/* --------------------------------------------------------------- archive */

/** The Creative Archive as the visitor sees it (files in the Recycle Bin left out). */
export function useArchive(): FsFolder {
  const catalog = useCatalog();
  const full = useMemo(() => buildArchive(catalog), [catalog]);
  const trash = useSystem((s) => s.prefs.trash);
  const purged = useSystem((s) => s.prefs.purged);
  return useMemo(() => withoutTrash(full, [...trash, ...purged]), [full, trash, purged]);
}

/** The whole archive, Recycle Bin included (for the bin itself). */
export function useFullArchive(): FsFolder {
  const catalog = useCatalog();
  return useMemo(() => buildArchive(catalog), [catalog]);
}

/** The system search index over apps, folders and records, without binned files. */
export function useSearchIndex(): SearchItem[] {
  const catalog = useCatalog();
  const root = useArchive();
  return useMemo(() => buildSearchIndex(catalog, root, APPS.filter((a) => a.id !== "test-pattern").map((a) => ({ id: a.id, name: a.name, description: a.description }))), [catalog, root]);
}

export const useTrash = () => useSystem((s) => s.prefs.trash);
export const trashFiles = (ids: string[]) => sys.dispatch({ type: "trash", ids });
export const restoreFiles = (ids: string[]) => sys.dispatch({ type: "restore", ids });
export const emptyTrash = () => {
  if (sys.getState().prefs.trash.length) playSound("empty-bin");
  sys.dispatch({ type: "emptyTrash" });
};

export { openSearch };

/* -------------------------------------------------------------- settings */

export type UserPrefs = Pick<Prefs, "identity" | "wallpaper" | "sound" | "volume" | "layout">;

export function usePrefs(): UserPrefs & { wallpaper: string } {
  const p = useSystem((s) => s.prefs);
  return { identity: p.identity, wallpaper: wallpaperOrDefault(p.wallpaper), sound: p.sound, volume: p.volume, layout: p.layout };
}

export function setPrefs(prefs: Partial<UserPrefs>) {
  sys.dispatch({ type: "setPrefs", prefs });
}

export const SYSTEM_OPTIONS = {
  wallpapers: WALLPAPERS.map((w) => ({ id: w.id as string, name: w.name as string })),
  identities: IDENTITY_IDS.map((id) => ({ id, name: IDENTITIES[id].name, tagline: IDENTITIES[id].tagline })),
  shortcuts: SHORTCUTS,
  layouts: [
    { id: "taskbar" as const, name: "Taskbar", note: "One bar along the bottom with Start, search and the clock" },
    { id: "classic" as const, name: "Menu bar and dock", note: "Menus along the top, apps in a dock" },
  ],
};

/** A small live preview of a wallpaper (Settings). */
export function WallpaperPreview({ identity, id }: { identity: IdentityId; id: string }) {
  return Wallpaper({ identity, id: wallpaperOrDefault(id) });
}

export const restart = () => commands.restart();

/** Forget everything this browser stored (preferences, Recycle Bin, emptied files, open windows) and start again. */
export function resetComputer() {
  try {
    localStorage.removeItem(PREFS_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable */
  }
  window.location.reload();
}

/** System sounds, respecting the visitor's sound setting and volume. */
export function playSound(name: "notice" | "empty-bin" | "refuse") {
  const p = sys.getState().prefs;
  if (!p.sound) return;
  ({ notice: playNotice, "empty-bin": playEmptyBin, refuse: playRefuse })[name](p.volume);
}

/** Play the notification sound at the current volume (Settings › Sound). */
export const previewSound = () => playSound("notice");
