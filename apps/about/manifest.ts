import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "about",
  name: "About This Computer",
  description: "System information: the person this computer belongs to.",
  icon: { glyph: "about", tint: "#A9A9AE" },
  defaultSize: { w: 760, h: 540 },
  minSize: { w: 520, h: 380 },
  singleInstance: true,
  desktop: true,
  dock: false,
  phase: 3,
  load: () => import("./About"),
};
