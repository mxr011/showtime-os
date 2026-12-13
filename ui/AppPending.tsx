"use client";
import { useWindow, type AppProps } from "@/os/api";
import { getApp } from "@/os/registry";
import { AppIcon } from "./AppIcon";

/**
 * Shown by apps whose full interface arrives in a later phase. Honest about it:
 * it says what the app will be and when, and never pretends to be the finished app.
 */
export default function AppPending({ windowId, layout }: AppProps) {
  const { win } = useWindow(windowId);
  const app = win ? getApp(win.appId) : undefined;
  if (!app) return null;
  return (
    <div className="grid h-full place-items-center bg-g2 p-6 text-center" data-testid="app-pending">
      <div className={`flex flex-col items-center gap-4 ${layout === "compact" ? "max-w-xs" : "max-w-sm"}`}>
        <AppIcon icon={app.icon} size={64} />
        <div>
          <h2 className="text-lg font-medium text-fg">{app.name}</h2>
          <p className="mt-1 text-sm text-muted">{app.description}</p>
        </div>
        <p className="meta text-faint">Installing in Phase {String(app.phase).padStart(2, "0")}</p>
        {app.simulates && (
          <p className="text-xs text-faint">
            An interface simulation inspired by {app.simulates}. Not affiliated with or endorsed by Adobe.
          </p>
        )}
      </div>
    </div>
  );
}
