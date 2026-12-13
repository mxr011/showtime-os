import type { ComponentType } from "react";
import type { Size } from "./store/windows";

/** Props every app view receives from its window. */
export type AppProps = {
  windowId: string;
  docId?: string;
  /** "desktop" inside a window; "compact" full-screen on phones */
  layout: "desktop" | "compact";
};

export type GlyphName =
  | "documents" | "music" | "about" | "experiments" | "recycle-bin"
  | "explorer" | "terminal" | "settings" | "test-pattern";

/** Icon description: a two-letter code (creative apps) or a glyph (system apps). Drawn by ui/AppIcon. */
export type IconSpec = { code: string; tint: string } | { glyph: GlyphName; tint: string };

export type AppManifest = {
  id: string;
  name: string;
  /** one line: what the app is for (shown while an app is pending and in Get Info) */
  description: string;
  icon: IconSpec;
  defaultSize: Size;
  minSize: Size;
  singleInstance: boolean;
  /** shown as a desktop icon / pinned in the dock */
  desktop: boolean;
  dock: boolean;
  /** development phase the full app arrives in; the shared pending view is shown until then */
  phase: number;
  /** interface simulation of a real product: name it here for the non-affiliation notice */
  simulates?: string;
  load: () => Promise<{ default: ComponentType<AppProps> }>;
};
