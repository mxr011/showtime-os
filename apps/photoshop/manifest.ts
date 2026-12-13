import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "photoshop",
  name: "Photoshop",
  description: "Stills and key visuals on a zoomable canvas with layers.",
  icon: { code: "Ps", tint: "#5FA2D9" },
  defaultSize: { w: 1180, h: 740 },
  minSize: { w: 680, h: 440 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 2,
  simulates: "Adobe Photoshop",
  load: () => import("@/ui/AppPending"),
};
