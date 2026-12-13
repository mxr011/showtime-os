import type { ImageMedia, VideoMedia, Work } from "@/lib/content/types";
import { buildSequence, fileName, STILL_SECONDS, type Sequence } from "@/lib/edit/sequence";

export type Layer = {
  index: number;                 // 1-based, top first (as numbered in the timeline)
  name: string;
  media: VideoMedia | ImageMedia;
  duration: number;
  label: string;                 // label colour
};

export type Comp = { slug: string; name: string; width: number; height: number; duration: number; layers: Layer[] };

const LABELS = ["#b2a35a", "#7a8fc2", "#c07a95", "#6fa58a", "#c2925f", "#8f7ac2", "#5f9fb2"];

/** A project as a composition: every local media item is a layer starting at 0. */
export function buildComp(work: Work): Comp {
  const layers: Layer[] = [];
  for (const m of work.media) {
    if (m.type === "embed") continue;
    layers.push({
      index: layers.length + 1,
      name: fileName(m.src),
      media: m,
      duration: m.type === "video" ? m.duration ?? STILL_SECONDS : STILL_SECONDS,
      label: LABELS[layers.length % LABELS.length],
    });
  }
  const first = layers[0]?.media;
  return {
    slug: work.slug,
    name: work.title,
    width: first?.width ?? 1920,
    height: first?.height ?? 1080,
    duration: Math.max(STILL_SECONDS, ...layers.map((l) => l.duration)),
    layers,
  };
}

/** The visible top layer (lowest index among shown layers, or the soloed one). */
export function topLayer(comp: Comp, hidden: Set<number>, solo: number | null): Layer | undefined {
  if (solo !== null) return comp.layers.find((l) => l.index === solo);
  return comp.layers.find((l) => !hidden.has(l.index));
}

/** Playback sequence for one layer (the transport plays what the viewer shows). */
export function layerSequence(comp: Comp, layer: Layer | undefined): Sequence {
  return buildSequence({ slug: `${comp.slug}#${layer?.index ?? 0}`, media: layer ? [layer.media] : [] });
}

/** AE-style time display: H:MM:SS:FF. */
export function aeTime(tc: string) {
  return tc.slice(1);
}
