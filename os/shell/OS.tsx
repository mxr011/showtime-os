"use client";
import { useCallback, useEffect } from "react";
import type { Catalog } from "@/lib/content/types";
import { CatalogContext } from "../api";
import { sys, useSystem, wm } from "../store";
import { readPrefs, readSession, writePrefs, writeSession } from "../persistence";
import { isIdentity } from "../identity";
import { isApp } from "../registry";
import { BootSequence } from "../boot/BootSequence";
import { ContextMenuHost } from "../menus/ContextMenu";
import { useGlobalShortcuts } from "../keyboard";
import { playStartup } from "../media/sounds";
import { DesktopShell } from "./DesktopShell";
import { MobileShell } from "./MobileShell";
import { useViewport } from "./useViewport";

/**
 * Root of the operating system (the only client island on the page).
 * Server render = the first boot frame (black, deterministic). On the client:
 * read preferences → boot → desktop. The desktop mounts under the boot screen
 * so it is ready the moment boot fades.
 */
export function OS({ catalog }: { catalog: Catalog }) {
  const ready = useSystem((s) => s.ready);
  const phase = useSystem((s) => s.phase);
  const returning = useSystem((s) => s.returning);
  const identity = useSystem((s) => s.prefs.identity);
  const viewport = useViewport();

  // 1. hydrate preferences (+ ?identity= and ?layout= for reviewing directions) and the tab's last session
  useEffect(() => {
    const prefs = readPrefs();
    const params = new URLSearchParams(window.location.search);
    const param = params.get("identity");
    if (isIdentity(param)) prefs.identity = param;
    const layout = params.get("layout");
    if (layout === "taskbar" || layout === "classic") prefs.layout = layout;
    sys.dispatch({ type: "hydrate", prefs });
    const session = readSession(isApp);
    if (session) wm.dispatch({ type: "hydrate", windows: session.windows, focusedId: session.focusedId });
  }, []);

  // 2. persist: preferences across visits, open windows for this tab only
  useEffect(() => {
    let prev = sys.getState().prefs;
    const unsubSys = sys.subscribe(() => {
      const { prefs, ready: r } = sys.getState();
      if (r && prefs !== prev) {
        prev = prefs;
        writePrefs(prefs);
      }
    });
    let t: ReturnType<typeof setTimeout>;
    const unsubWm = wm.subscribe(() => {
      clearTimeout(t);
      t = setTimeout(() => {
        const s = wm.getState();
        writeSession({ windows: s.order.map((id) => s.windows[id]), focusedId: s.focusedId });
      }, 250);
    });
    return () => {
      unsubSys();
      unsubWm();
      clearTimeout(t);
    };
  }, []);

  // 3. identity tokens live on <html> so every layer (and portals) can read them
  useEffect(() => {
    document.documentElement.dataset.identity = identity;
  }, [identity]);

  useGlobalShortcuts(phase === "desktop");

  const onBootDone = useCallback((gesture: boolean) => {
    const { prefs, returning: wasReturning } = sys.getState();
    if (gesture && prefs.sound) playStartup(prefs.identity, prefs.volume);
    sys.dispatch({ type: "bootDone" });
    if (!wasReturning) {
      sys.dispatch({
        type: "notify",
        notice: { title: "Welcome", body: "Double-click an icon to open it. Drag a window by its title bar. Right-click the desktop for more." },
      });
    }
  }, []);

  const owner = catalog.profile.name || "its owner";

  return (
    <CatalogContext.Provider value={catalog}>
      {ready && (viewport === "compact" ? <MobileShell /> : <DesktopShell />)}
      {ready && <ContextMenuHost />}
      {phase === "boot" &&
        (ready ? (
          <BootSequence key={`${identity}-${returning}`} identity={identity} returning={returning} owner={owner} onDone={onBootDone} />
        ) : (
          <div className="fixed inset-0 z-[2000] bg-black" data-testid="boot-blank" />
        ))}
    </CatalogContext.Provider>
  );
}
