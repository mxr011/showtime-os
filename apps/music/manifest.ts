import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "music",
  name: "Music",
  description: "Original productions, edits and sets, playing in the background.",
  icon: { glyph: "music", tint: "#C98F9F" },
  defaultSize: { w: 860, h: 560 },
  minSize: { w: 380, h: 420 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 3,
  load: () => import("@/ui/AppPending"),
};
