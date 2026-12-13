import type { Catalog, ImageMedia, Work } from "@/lib/content/types";
import { APP_CATEGORIES } from "@/lib/content/types";
import { fileName } from "@/lib/edit/sequence";

export type PsLayer = { id: number; name: string; image: ImageMedia; background: boolean };
export type PsDoc = { slug: string; title: string; file: string; width: number; height: number; layers: PsLayer[]; work: Work; group: string };

/** A project as a layered document: its still images become layers, the first one at the bottom. */
export function buildDoc(work: Work, group: string): PsDoc | null {
  const images = work.media.filter((m): m is ImageMedia => m.type === "image");
  if (!images.length) return null;
  const base = images[0];
  return {
    slug: work.slug,
    title: work.title,
    file: `${work.slug}.psd`,
    width: base.width,
    height: base.height,
    group,
    work,
    // top first, as the Layers panel lists them
    layers: images
      .map((image, i) => ({ id: i + 1, name: i === 0 ? "Background" : fileName(image.src).replace(/\.\w+$/, ""), image, background: i === 0 }))
      .reverse(),
  };
}

/**
 * Documents Photoshop can open: work placed in Photoshop under its categories, then
 * stills from any other project under "Film stills" (frames from the films themselves).
 */
export function photoshopDocs(c: Catalog): PsDoc[] {
  const out: PsDoc[] = [];
  const placed = new Set<string>();
  for (const category of APP_CATEGORIES.photoshop) {
    for (const w of c.work) {
      if (!w.apps.some((p) => p.app === "photoshop" && p.category === category)) continue;
      const d = buildDoc(w, category);
      if (d) {
        out.push(d);
        placed.add(w.slug);
      }
    }
  }
  for (const w of c.work) {
    if (placed.has(w.slug)) continue;
    const d = buildDoc(w, "Film stills");
    if (d) out.push(d);
  }
  return out;
}

/** Zoom that fits a w×h document inside a viewport with a margin. */
export function fitScale(docW: number, docH: number, vw: number, vh: number, margin = 32): number {
  if (!vw || !vh) return 0.25;
  return Math.min((vw - margin * 2) / docW, (vh - margin * 2) / docH, 1);
}

export const ZOOM_STEPS = [0.0625, 0.0833, 0.125, 0.1667, 0.25, 0.3333, 0.5, 0.6667, 1, 1.5, 2, 3, 4];

export function zoomStep(current: number, dir: 1 | -1): number {
  if (dir > 0) return ZOOM_STEPS.find((z) => z > current + 1e-4) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
  return [...ZOOM_STEPS].reverse().find((z) => z < current - 1e-4) ?? ZOOM_STEPS[0];
}
