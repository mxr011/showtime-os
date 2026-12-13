"use client";
import { memo, useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useWM, wm } from "../store";
import { effectiveBounds, type Bounds } from "../store/windows";
import { getApp } from "../registry";
import { EDGES, resizeBounds, unmaximizeUnderPointer, type Edge } from "./gestures";
import { AppHost } from "./AppHost";
import { MediaSession } from "../media/MediaSession";
import { AppIcon } from "@/ui/AppIcon";
import { openContextMenu } from "../menus/ContextMenu";
import { commands } from "../commands";
import { notify } from "../api";

const DRAG_THRESHOLD = 3;
const KEY_STEP = 16;

function apply(el: HTMLElement, b: Bounds) {
  el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
  el.style.width = `${b.w}px`;
  el.style.height = `${b.h}px`;
}

/**
 * A managed window. Position and size are applied as styles; during drag/resize the
 * element is moved directly (no React render per pointer move) and the result is
 * committed to the store on release. Minimised windows stay mounted, hidden and inert.
 */
export const Window = memo(function Window({ id }: { id: string }) {
  const win = useWM((s) => s.windows[id]);
  const area = useWM((s) => s.area);
  const z = useWM((s) => s.order.indexOf(id));
  const focused = useWM((s) => s.focusedId === id);
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const prevMax = useRef(win?.maximized);

  const b = win ? effectiveBounds(win, area) : null;

  // animate maximise/restore only (never drags)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !win || prevMax.current === win.maximized) return;
    prevMax.current = win.maximized;
    el.dataset.anim = "true";
    const t = setTimeout(() => delete el.dataset.anim, 240);
    return () => clearTimeout(t);
  }, [win?.maximized, win]);

  // hidden windows pause their foreground media
  useEffect(() => {
    if (win?.minimized && ref.current) MediaSession.pauseWithin(ref.current);
  }, [win?.minimized]);

  if (!win || !b) return null;
  const app = getApp(win.appId);
  if (!app) return null;

  const focus = () => {
    if (!focused) wm.dispatch({ type: "focus", id });
  };

  /* ---------------------------------------------------------- move */
  const onTitlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const el = ref.current;
    if (!el) return;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    let start = { ...b };
    const sx = e.clientX;
    const sy = e.clientY;
    let moving = false;
    let last = start;

    const move = (ev: globalThis.PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!moving) {
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
        moving = true;
        el.dataset.dragging = "true";
        if (win.maximized) {
          start = unmaximizeUnderPointer(win.bounds, area, sx, sy);
          wm.dispatch({ type: "setBounds", id, bounds: start });
        }
      }
      last = { ...start, x: start.x + dx, y: start.y + dy };
      apply(el, last);
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      delete el.dataset.dragging;
      if (moving) {
        wm.dispatch({ type: "setBounds", id, bounds: last });
        // the reducer may clamp: re-sync the element with the committed state
        const committed = wm.getState().windows[id];
        if (committed) apply(el, committed.bounds);
      }
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };

  /* -------------------------------------------------------- resize */
  const onEdgePointerDown = (edge: Edge) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const el = ref.current;
    if (!el) return;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    focus();
    const start = { ...b };
    const sx = e.clientX;
    const sy = e.clientY;
    let last = start;
    const move = (ev: globalThis.PointerEvent) => {
      last = resizeBounds(start, edge, ev.clientX - sx, ev.clientY - sy, win.minSize, area);
      apply(el, last);
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      wm.dispatch({ type: "setBounds", id, bounds: last });
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };

  /* ------------------------------------------------------ keyboard */
  const onTitleKeyDown = (e: KeyboardEvent) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const v = d[e.key];
    if (v && !e.altKey) {
      e.preventDefault();
      const [dx, dy] = v;
      const next = e.shiftKey
        ? { ...b, w: b.w + dx * KEY_STEP, h: b.h + dy * KEY_STEP }
        : { ...b, x: b.x + dx * KEY_STEP, y: b.y + dy * KEY_STEP };
      wm.dispatch({ type: "setBounds", id, bounds: next });
    } else if (e.key === "Enter") {
      e.preventDefault();
      commands.toggleMaximize(id);
    }
  };

  // the window menu: right-click the title bar or click the app icon (the old File/Window menus live here)
  const windowMenu = (x: number, y: number, keyboard = false) =>
    openContextMenu(x, y, [
      ...(!app.singleInstance ? [{ label: "New Window", onSelect: () => commands.newWindow(app.id) }, { kind: "separator" as const }] : []),
      { label: "Minimise", shortcut: "Alt M", onSelect: () => commands.minimizeWindow(id) },
      { label: win.maximized ? "Restore" : "Maximise", shortcut: "Alt ↑", onSelect: () => commands.toggleMaximize(id) },
      { label: `About ${app.name}`, onSelect: () => notify({ title: app.name, body: app.description, appId: app.id }) },
      { kind: "separator" },
      { label: "Close", shortcut: "Alt W", onSelect: () => commands.closeWindow(id) },
    ], `${win.title} window`, keyboard);
  const onTitleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    windowMenu(e.clientX, e.clientY);
  };

  const state = win.minimized ? "minimized" : win.maximized ? "maximized" : "normal";

  return (
    <section
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      inert={win.minimized}
      data-window-id={id}
      data-app={win.appId}
      data-state={state}
      data-focused={focused}
      data-maximized={win.maximized}
      data-minimized={win.minimized}
      data-bounds={`${b.x},${b.y},${b.w},${b.h}`}
      className="os-window flex flex-col overflow-hidden bg-g2 outline-none"
      style={{ transform: `translate3d(${b.x}px, ${b.y}px, 0)`, width: b.w, height: b.h, zIndex: 10 + z }}
      onPointerDownCapture={focus}
    >
      <div
        className={`flex h-8 shrink-0 touch-none items-center gap-2 border-b border-line pr-1 pl-2.5 ${
          focused ? "bg-linear-to-b from-g5 to-g4" : "bg-g3"
        }`}
        onPointerDown={onTitlePointerDown}
        onDoubleClick={(e) => !(e.target as HTMLElement).closest("button") && commands.toggleMaximize(id)}
        onContextMenu={onTitleContextMenu}
        data-testid="titlebar"
      >
        <button
          type="button"
          aria-label={`${app.name} window menu`}
          title="Window menu"
          className="-ml-1 grid size-7 shrink-0 place-items-center rounded-control hover:bg-g5"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            windowMenu(r.left, r.bottom + 2, e.detail === 0);
          }}
          onDoubleClick={() => commands.closeWindow(id)}
          data-testid="win-menu"
        >
          <AppIcon icon={app.icon} size={18} />
        </button>
        <h2
          id={titleId}
          tabIndex={0}
          onKeyDown={onTitleKeyDown}
          aria-describedby={`${titleId}-help`}
          className={`min-w-0 flex-1 truncate text-ui outline-offset-2 ${focused ? "text-fg" : "text-muted"}`}
        >
          {win.title}
        </h2>
        <span id={`${titleId}-help`} hidden>
          Arrow keys move the window, Shift and arrows resize, Enter maximises.
        </span>
        <WindowControls id={id} maximized={win.maximized} title={win.title} />
      </div>
      <div className="relative min-h-0 flex-1">
        <AppHost key={win.docId ?? ""} appId={win.appId} windowId={id} docId={win.docId} layout="desktop" />
      </div>
      {!win.maximized && EDGES.map((edge) => <div key={edge} className={`rz rz-${edge}`} data-edge={edge} onPointerDown={onEdgePointerDown(edge)} />)}
    </section>
  );
});

function WindowControls({ id, maximized, title }: { id: string; maximized: boolean; title: string }) {
  const btn = "grid h-6 w-7 place-items-center rounded-control text-muted hover:bg-g6 hover:text-fg";
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" className={btn} aria-label={`Minimise ${title}`} title="Minimise (Alt M)" onClick={() => commands.minimizeWindow(id)} data-testid="win-minimize">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 5.5h8" stroke="currentColor" strokeWidth="1.2" /></svg>
      </button>
      <button type="button" className={btn} aria-label={`${maximized ? "Restore" : "Maximise"} ${title}`} title={`${maximized ? "Restore" : "Maximise"} (Alt ↑)`} onClick={() => commands.toggleMaximize(id)} data-testid="win-maximize">
        {maximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M1.5 3.5h5v5h-5zM3.5 3.5v-2h5v5h-2" stroke="currentColor" strokeWidth="1.1" /></svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M1.5 1.5h7v7h-7z" stroke="currentColor" strokeWidth="1.1" /></svg>
        )}
      </button>
      <button type="button" className={`${btn} hover:bg-[#b8433a] hover:text-white`} aria-label={`Close ${title}`} title="Close (Alt W)" onClick={() => commands.closeWindow(id)} data-testid="win-close">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.2" /></svg>
      </button>
    </div>
  );
}
