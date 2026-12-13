import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "premiere",
  name: "Premiere Pro",
  description: "Edits and films in an editing workspace, with the timeline bound to real playback.",
  icon: { code: "Pr", tint: "#B58BD0" },
  defaultSize: { w: 1280, h: 780 },
  minSize: { w: 760, h: 480 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 2,
  simulates: "Adobe Premiere Pro",
  load: () => import("@/ui/AppPending"),
};
