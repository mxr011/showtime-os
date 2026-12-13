import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "explorer",
  name: "Files",
  description: "Browse the whole computer, including the Creative Archive.",
  icon: { glyph: "explorer", tint: "#C7B27F" },
  defaultSize: { w: 1090, h: 710 },
  minSize: { w: 520, h: 360 },
  singleInstance: false,
  desktop: true,
  dock: true,
  phase: 4,
  load: () => import("./Explorer"),
};
