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
import { Taskbar, TASKBAR_H } from "../taskbar/Taskbar";
import type { Layout } from "../persistence";

/** The work area is the screen between the system bar and the dock. Kept in sync with the viewport. */
function measureArea(layout: Layout) {
  if (layout === "taskbar") return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight - TASKBAR_H };
  return { x: 0, y: SYSTEM_BAR_H, w: window.innerWidth, h: window.innerHeight - SYSTEM_BAR_H - DOCK_H };
}

export function DesktopShell() {
  const identity = useSystem((s) => s.prefs.identity);
  const wallpaper = useSystem((s) => s.prefs.wallpaper);
  const layout = useSystem((s) => s.prefs.layout);

  useLayoutEffect(() => {
    let raf = 0;
    const sync = () => wm.dispatch({ type: "setArea", area: measureArea(layout) });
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
  }, [layout]);

  const taskbar = layout === "taskbar";
  return (
    <div className="fixed inset-0 overflow-hidden" data-shell="desktop" data-layout={layout}>
      <Wallpaper identity={identity} id={wallpaperOrDefault(wallpaper)} />
      <main aria-label="Desktop" className="absolute inset-x-0" style={taskbar ? { top: 0, bottom: TASKBAR_H } : { top: SYSTEM_BAR_H, bottom: DOCK_H }}>
        <Desktop />
      </main>
      <WindowLayer />
      {taskbar ? (
        <Taskbar />
      ) : (
        <>
          <SystemBar />
          <Dock />
        </>
      )}
      <Notifications />
      <SearchOverlay />
    </div>
  );
}
