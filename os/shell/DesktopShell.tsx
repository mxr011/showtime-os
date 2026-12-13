"use client";
import { useLayoutEffect } from "react";
import { useSystem, wm } from "../store";
import { Wallpaper, wallpaperOrDefault } from "../desktop/Wallpaper";
import { Desktop } from "../desktop/Desktop";
import { WindowLayer } from "../window/WindowLayer";
import { SystemBar, SYSTEM_BAR_H } from "../systembar/SystemBar";
import { Dock, DOCK_H } from "../dock/Dock";
import { Notifications } from "../notifications/Notifications";
import { SearchOverlay } from "../search/SearchOverlay";

/** The work area is the screen between the system bar and the dock. Kept in sync with the viewport. */
function measureArea() {
  return { x: 0, y: SYSTEM_BAR_H, w: window.innerWidth, h: window.innerHeight - SYSTEM_BAR_H - DOCK_H };
}

export function DesktopShell() {
  const identity = useSystem((s) => s.prefs.identity);
  const wallpaper = useSystem((s) => s.prefs.wallpaper);

  useLayoutEffect(() => {
    let raf = 0;
    const sync = () => wm.dispatch({ type: "setArea", area: measureArea() });
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden" data-shell="desktop">
      <Wallpaper identity={identity} id={wallpaperOrDefault(wallpaper)} />
      <main aria-label="Desktop" className="absolute inset-x-0" style={{ top: SYSTEM_BAR_H, bottom: DOCK_H }}>
        <Desktop />
      </main>
      <WindowLayer />
      <SystemBar />
      <Dock />
      <Notifications />
      <SearchOverlay />
    </div>
  );
}
