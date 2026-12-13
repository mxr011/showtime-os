"use client";
import { notify, openApp, useWindow, type AppProps } from "@/os/api";

const BARS = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];

/**
 * Development app (Phase 01): a broadcast-style test pattern that reports its own window
 * state live and drives every window action, so the window manager can be checked by hand.
 */
export default function TestPattern({ windowId, layout }: AppProps) {
  const { win, focused, stackIndex, close, minimize, toggleMaximize } = useWindow(windowId);
  if (!win) return null;
  const rows: [string, string][] = [
    ["Window", win.id],
    ["State", win.maximized ? "maximised" : "normal"],
    ["Focused", focused ? "yes" : "no"],
    ["Stack", String(stackIndex)],
    ["Position", `${win.bounds.x}, ${win.bounds.y}`],
    ["Size", `${win.bounds.w} × ${win.bounds.h}`],
    ["Minimum", `${win.minSize.w} × ${win.minSize.h}`],
    ["Layout", layout],
  ];
  const btn = "rounded-control border border-line-strong bg-g4 px-2.5 py-1 text-ui text-fg hover:bg-g5 active:bg-g6";
  return (
    <div className="flex h-full flex-col bg-g2" data-testid="test-pattern">
      <div className="flex h-24 shrink-0" aria-hidden="true">
        {BARS.map((c) => (
          <div key={c} className="flex-1 opacity-80" style={{ background: c }} />
        ))}
      </div>
      <div className="flex h-3 shrink-0" aria-hidden="true">
        {[...BARS].reverse().map((c, i) => (
          <div key={c} className="flex-1" style={{ background: i % 2 ? "#101010" : c, opacity: 0.6 }} />
        ))}
      </div>
      <div className="panel-scroll grid min-h-0 flex-1 gap-4 p-4 sm:grid-cols-[1fr_auto]">
        <dl className="grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1 font-mono text-xs selectable" data-testid="window-readout">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-faint">{k}</dt>
              <dd className="tabular text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col items-stretch gap-1.5 self-start">
          <button type="button" className={btn} onClick={() => openApp("test-pattern")}>Open another</button>
          <button type="button" className={btn} onClick={minimize}>Minimise</button>
          <button type="button" className={btn} onClick={toggleMaximize}>{win.maximized ? "Restore" : "Maximise"}</button>
          <button type="button" className={btn} onClick={() => notify({ title: "Test Pattern", body: `Signal from ${win.id}.`, appId: "test-pattern" })}>
            Send notification
          </button>
          <button type="button" className={btn} onClick={close}>Close</button>
        </div>
      </div>
      <p className="meta border-t border-line px-4 py-2 text-faint">Development app · removed before release</p>
    </div>
  );
}
