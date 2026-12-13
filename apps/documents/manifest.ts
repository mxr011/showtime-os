import type { AppManifest } from "@/os/types";

export const manifest: AppManifest = {
  id: "documents",
  name: "Documents",
  description: "Concepts, strategies, treatments and notes.",
  icon: { glyph: "documents", tint: "#9FB4C7" },
  defaultSize: { w: 980, h: 680 },
  minSize: { w: 560, h: 400 },
  singleInstance: true,
  desktop: true,
  dock: true,
  phase: 3,
  load: () => import("@/ui/AppPending"),
};
