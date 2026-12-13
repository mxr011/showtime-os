import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "settings",
  name: "Settings",
  description: "Wallpaper, sound and display preferences.",
  icon: { glyph: "settings", tint: "#A9A9AE" },
  defaultSize: { w: 900, h: 640 },
  minSize: { w: 560, h: 400 },
  singleInstance: true,
  desktop: false,
  dock: true,
  phase: 4,
  load: () => import("./Settings"),
};
