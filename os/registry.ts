/**
 * The app registry: the single seam between the OS layer and the app layer.
 * The OS only knows manifests (small, static). Each app's view is code-split and
 * loaded on first open through manifest.load().
 */
import type { AppManifest } from "./types";
import type { OpenSpec } from "./store/windows";
import { manifest as afterEffects } from "@/apps/after-effects/manifest";
import { manifest as premiere } from "@/apps/premiere/manifest";
import { manifest as photoshop } from "@/apps/photoshop/manifest";
import { manifest as illustrator } from "@/apps/illustrator/manifest";
import { manifest as documents } from "@/apps/documents/manifest";
import { manifest as music } from "@/apps/music/manifest";
import { manifest as about } from "@/apps/about/manifest";
import { manifest as experiments } from "@/apps/experiments/manifest";
import { manifest as recycleBin } from "@/apps/recycle-bin/manifest";
import { manifest as explorer } from "@/apps/explorer/manifest";
import { manifest as terminal } from "@/apps/terminal/manifest";
import { manifest as settings } from "@/apps/settings/manifest";
import { manifest as testPattern } from "@/apps/test-pattern/manifest";

/** Desktop order (the brief's order), then system apps. */
export const APPS: AppManifest[] = [
  afterEffects, premiere, photoshop, illustrator, documents, music, about, experiments, recycleBin,
  testPattern, explorer, terminal, settings,
];

const byId = new Map(APPS.map((a) => [a.id, a]));
export const getApp = (id: string) => byId.get(id);
export const isApp = (id: string) => byId.has(id);

export const desktopApps = APPS.filter((a) => a.desktop);
/** Pinned in the dock; Recycle Bin always sits last, after a separator. */
export const dockApps = APPS.filter((a) => a.dock && a.id !== "recycle-bin");
export const DOCK_TRAILING = "recycle-bin";

export function openSpec(app: AppManifest, docId?: string, title?: string): OpenSpec {
  return {
    appId: app.id,
    title: title ?? app.name,
    docId,
    size: app.defaultSize,
    minSize: app.minSize,
    singleInstance: app.singleInstance,
  };
}
