"use client";
/**
 * The OS's public API for apps. Apps import from here, ui/ and lib/content only:
 * never from other apps and never from OS internals.
 */
import { createContext, useContext, useEffect, type RefObject } from "react";
import type { Catalog } from "@/lib/content/types";
import { sys, useSystem, useWM, wm } from "./store";
import { IDENTITIES } from "./identity";
import { APPS, getApp, openSpec } from "./registry";
import { MediaSession } from "./media/MediaSession";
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
    close: () => wm.dispatch({ type: "close", id: windowId }),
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
