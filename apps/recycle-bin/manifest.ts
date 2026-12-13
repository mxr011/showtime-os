import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "recycle-bin",
  name: "Recycle Bin",
  description: "Things that did not make the cut.",
  icon: { glyph: "recycle-bin", tint: "#A9A9AE" },
  defaultSize: { w: 720, h: 480 },
  minSize: { w: 420, h: 320 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 4,
  load: () => import("@/ui/AppPending"),
};
