import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "test-pattern",
  name: "Test Pattern",
  description: "Development app that exercises every window behaviour.",
  icon: { glyph: "test-pattern", tint: "#A9A9AE" },
  defaultSize: { w: 620, h: 460 },
  minSize: { w: 380, h: 300 },
  singleInstance: false,
  desktop: true,
  dock: true,
  phase: 1,
  load: () => import("./TestPattern"),
};
