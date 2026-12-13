import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "after-effects",
  name: "After Effects",
  description: "Motion work in a composition viewer with a scrubbable timeline.",
  icon: { code: "Ae", tint: "#8E87D6" },
  defaultSize: { w: 1240, h: 760 },
  minSize: { w: 720, h: 460 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 2,
  simulates: "Adobe After Effects",
  load: () => import("@/ui/AppPending"),
};
