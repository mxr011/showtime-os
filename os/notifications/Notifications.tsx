"use client";
import { useEffect, useRef } from "react";
import { sys, useSystem } from "../store";
import { getApp } from "../registry";
import { AppIcon } from "@/ui/AppIcon";
import { playNotice } from "../media/sounds";
import type { Notice } from "../store/system";

const LIFETIME = 6000;

/** Toasts under the system bar. Polite live region; hover or focus pauses dismissal. */
export function Notifications() {
  const notices = useSystem((s) => s.notices);
  const sound = useSystem((s) => s.prefs.sound);
  const volume = useSystem((s) => s.prefs.volume);
  const last = useRef(0);

  useEffect(() => {
    const newest = notices[notices.length - 1];
    if (newest && newest.id > last.current) {
      last.current = newest.id;
      if (sound) playNotice(volume);
    }
  }, [notices, sound, volume]);

  return (
    <div aria-live="polite" aria-label="Notifications" className="pointer-events-none absolute top-9 right-2 z-[950] flex w-80 flex-col gap-2" data-testid="notifications">
      {notices.map((n) => (
        <Toast key={n.id} notice={n} />
      ))}
    </div>
  );
}

function Toast({ notice }: { notice: Notice }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const app = notice.appId ? getApp(notice.appId) : null;
  const dismiss = () => sys.dispatch({ type: "dismiss", id: notice.id });
  const start = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(dismiss, LIFETIME);
  };
  const stop = () => clearTimeout(timer.current);

  useEffect(() => {
    timer.current = setTimeout(() => sys.dispatch({ type: "dismiss", id: notice.id }), LIFETIME);
    return () => clearTimeout(timer.current);
  }, [notice.id]);

  return (
    <div
      role="status"
      className="pointer-events-auto flex gap-2.5 rounded-window border border-line-strong bg-g3/96 p-3 shadow-(--shadow-window-focus) motion-safe:animate-[win-in_200ms_var(--ease-out)]"
      onPointerEnter={stop}
      onPointerLeave={start}
      onFocus={stop}
      onBlur={start}
    >
      {app && <AppIcon icon={app.icon} size={28} className="shrink-0" />}
      <div className="min-w-0 flex-1">
        <p className="text-ui font-semibold text-fg">{notice.title}</p>
        {notice.body && <p className="mt-0.5 text-ui whitespace-pre-line text-muted">{notice.body}</p>}
      </div>
      <button type="button" aria-label="Dismiss notification" className="grid h-5 w-5 shrink-0 place-items-center rounded-control text-faint hover:bg-g5 hover:text-fg" onClick={dismiss}>
        <svg width="8" height="8" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.4" /></svg>
      </button>
    </div>
  );
}
