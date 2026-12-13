import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "settings",
  name: "Settings",
  description: "Wallpaper, sound and display preferences.",
  icon: { glyph: "settings", tint: "#A9A9AE" },
  defaultSize: { w: 760, h: 540 },
  minSize: { w: 560, h: 400 },
  singleInstance: true,
  desktop: false,
  dock: false,
  phase: 4,
  load: () => import("@/ui/AppPending"),
};
