import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "terminal",
  name: "Terminal",
  description: "A command line for the curious.",
  icon: { glyph: "terminal", tint: "#A9A9AE" },
  defaultSize: { w: 760, h: 480 },
  minSize: { w: 420, h: 280 },
  singleInstance: false,
  desktop: false,
  dock: false,
  phase: 4,
  load: () => import("@/ui/AppPending"),
};
