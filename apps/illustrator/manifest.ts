import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "illustrator",
  name: "Illustrator",
  description: "Identity, logo and vector work on artboards.",
  icon: { code: "Ai", tint: "#D9905A" },
  defaultSize: { w: 1180, h: 740 },
  minSize: { w: 680, h: 440 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 3,
  simulates: "Adobe Illustrator",
  load: () => import("@/ui/AppPending"),
};
