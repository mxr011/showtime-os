/**
 * Editing model shared by the creative apps (Premiere timeline, After Effects layers).
 * Pure: no DOM, no React. A Work's local media becomes a sequence of clips laid end to end;
 * linked (embedded) media is kept aside because its duration is not ours to know.
 */
import type { EmbedMedia, ImageMedia, Media, VideoMedia, Work } from "../content/types.ts";

export const FPS = 25;
/** How long a still sits on the timeline when it has no duration of its own. */
export const STILL_SECONDS = 4;

export type Clip = {
  id: string;
  index: number;          // position in work.media
  kind: "video" | "image";
  media: VideoMedia | ImageMedia;
  label: string;          // file name, e.g. "manifesto.mp4"
  start: number;          // seconds on the sequence
  duration: number;       // seconds
  hasAudio: boolean;
};

export type Sequence = {
  slug: string;
  clips: Clip[];
  linked: { index: number; media: EmbedMedia }[];
  duration: number;
  width: number;          // frame size of the first clip (sequence settings)
  height: number;
};

export function fileName(src: string): string {
  const clean = src.split("?")[0];
  return clean.slice(clean.lastIndexOf("/") + 1) || clean;
}

export function buildSequence(work: Pick<Work, "slug" | "media">, stillSeconds = STILL_SECONDS): Sequence {
  const clips: Clip[] = [];
  const linked: Sequence["linked"] = [];
  let t = 0;
  work.media.forEach((m: Media, index) => {
    if (m.type === "embed") {
      linked.push({ index, media: m });
      return;
    }
    const duration = m.type === "video" ? m.duration ?? stillSeconds : stillSeconds;
    clips.push({
      id: `${work.slug}:${index}`,
      index,
      kind: m.type,
      media: m,
      label: fileName(m.src),
      start: t,
      duration,
      hasAudio: m.type === "video" && !!m.hasAudio,
    });
    t += duration;
  });
  const first = clips[0]?.media ?? linked[0]?.media;
  return { slug: work.slug, clips, linked, duration: t, width: first?.width ?? 1920, height: first?.height ?? 1080 };
}

/** The clip under time t (the last clip owns the very end). */
export function clipAt(seq: Sequence, t: number): Clip | undefined {
  if (!seq.clips.length) return undefined;
  const time = clampTime(seq, t);
  for (const c of seq.clips) if (time < c.start + c.duration) return c;
  return seq.clips[seq.clips.length - 1];
}

export function clampTime(seq: Sequence, t: number): number {
  return Math.min(Math.max(0, t), seq.duration);
}

/** Edit points: every clip start plus the sequence end. */
export function editPoints(seq: Sequence): number[] {
  return [...seq.clips.map((c) => c.start), seq.duration];
}

const EPS = 1 / FPS / 2;

export function nextEdit(seq: Sequence, t: number): number {
  return editPoints(seq).find((p) => p > t + EPS) ?? seq.duration;
}

export function prevEdit(seq: Sequence, t: number): number {
  const pts = editPoints(seq).filter((p) => p < t - EPS);
  return pts.length ? pts[pts.length - 1] : 0;
}

export function snapToFrame(t: number, fps = FPS): number {
  return Math.round(t * fps) / fps;
}

/** SMPTE-style timecode HH:MM:SS:FF. */
export function timecode(t: number, fps = FPS): string {
  const total = Math.max(0, Math.round(t * fps));
  const f = total % fps;
  const s = Math.floor(total / fps);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(f)}`;
}

/** Short duration label, e.g. 1:37 or 0:05. */
export function shortDuration(t: number): string {
  const s = Math.round(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Pixels per second that fit `duration` into `width` (with a small tail margin). */
export function fitZoom(duration: number, width: number): number {
  if (duration <= 0 || width <= 0) return 50;
  return Math.max(2, (width * 0.96) / duration);
}

const STEPS = [1 / FPS, 5 / FPS, 10 / FPS, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];

/** Ruler spacing: the smallest step whose labels sit at least `minPx` apart. */
export function rulerStep(pxPerSec: number, minPx = 70): { major: number; minor: number } {
  const major = STEPS.find((s) => s * pxPerSec >= minPx) ?? STEPS[STEPS.length - 1];
  const minorCount = major >= 1 && major % 5 === 0 ? 5 : major >= 1 ? 4 : 5;
  return { major, minor: major / minorCount };
}
