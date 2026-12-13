"use client";
import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";
import type { AppProps } from "../types";
import { APPS, getApp } from "../registry";

/** One lazy view per app, created once at module load; the code itself loads on first open. */
const VIEWS: Record<string, ComponentType<AppProps>> = Object.fromEntries(APPS.map((a) => [a.id, lazy(a.load)]));

class AppErrorBoundary extends Component<{ name: string; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="grid h-full place-items-center bg-g2 p-6 text-center">
        <div>
          <p className="text-sm text-fg">{this.props.name} quit unexpectedly.</p>
          <p className="meta mt-2 text-faint">{this.state.error.message}</p>
        </div>
      </div>
    );
  }
}

function Loading() {
  return (
    <div className="grid h-full place-items-center bg-g2" aria-busy="true">
      <span className="meta text-faint">Opening…</span>
    </div>
  );
}

export function AppHost({ appId, ...props }: AppProps & { appId: string }) {
  const View = VIEWS[appId];
  if (!View) return null;
  return (
    <AppErrorBoundary name={getApp(appId)?.name ?? appId}>
      <Suspense fallback={<Loading />}>
        <View {...props} />
      </Suspense>
    </AppErrorBoundary>
  );
}
