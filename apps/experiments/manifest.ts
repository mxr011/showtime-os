import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "experiments",
  name: "Experiments",
  description: "Unreleased and unusual work that does not fit a category.",
  icon: { glyph: "experiments", tint: "#8FBF9A" },
  defaultSize: { w: 1000, h: 680 },
  minSize: { w: 520, h: 400 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 3,
  load: () => import("@/ui/AppPending"),
};
