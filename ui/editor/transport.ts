"use client";
/**
 * Playback engine for sequence-based apps. One instance per app window.
 *
 * The sequence clock lives here, not in React: the playhead, timecode and meters subscribe
 * with onTime() and write to the DOM directly, so playback and scrubbing never re-render React.
 * React only hears about coarse changes (play state, current clip) through onState().
 *
 * One <video> element is reused for every video clip (src swaps at edits); stills are timed
 * by the animation-frame clock. Scrubbing coalesces seeks: while the element is still seeking,
 * only the latest requested time is kept and applied on "seeked".
 */
import { clampTime, clipAt, FPS, snapToFrame, type Clip, type Sequence } from "@/lib/edit/sequence";

type Listener = (t: number) => void;

export type TransportState = { playing: boolean; clipId: string | undefined; ready: boolean };

export class Transport {
  seq: Sequence;
  time = 0;
  playing = false;
  /** wrap to the start at the end instead of stopping (After Effects previews) */
  private loop = false;
  private clip: Clip | undefined;
  private video: HTMLVideoElement | null = null;
  private pending: number | null = null;
  private raf = 0;
  private last = 0;
  private timeListeners = new Set<Listener>();
  private stateListeners = new Set<() => void>();
  private state: TransportState = { playing: false, clipId: undefined, ready: false };
  private detach: (() => void) | null = null;

  constructor(seq: Sequence) {
    this.seq = seq;
  }

  /* ------------------------------------------------------------ wiring */

  attach(video: HTMLVideoElement | null) {
    this.detach?.();
    this.detach = null;
    this.video = video;
    if (!video) return;
    const onMeta = () => {
      if (this.pending !== null) this.applyLocal(this.pending, false);
      if (this.playing && this.clip?.kind === "video") void this.playVideo();
      this.publish();
    };
    const onSeeked = () => {
      if (this.pending !== null) {
        const p = this.pending;
        this.pending = null;
        this.applyLocal(p, true);
      }
    };
    const onPause = () => {
      // paused from outside (another source took the audio, tab hidden): follow it
      if (this.playing && this.clip?.kind === "video" && !video.ended && video.readyState > 0 && !this.swapping) this.pause();
    };
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("pause", onPause);
    this.detach = () => {
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("pause", onPause);
    };
    this.load(clipAt(this.seq, this.time), true);
    this.seek(this.time);
  }

  setSequence(seq: Sequence) {
    this.pause();
    this.seq = seq;
    this.clip = undefined;
    this.time = 0;
    this.seek(0);
  }

  setLoop(loop: boolean) {
    this.loop = loop;
  }

  onTime(cb: Listener) {
    this.timeListeners.add(cb);
    cb(this.time);
    return () => void this.timeListeners.delete(cb);
  }

  onState = (cb: () => void) => {
    this.stateListeners.add(cb);
    return () => void this.stateListeners.delete(cb);
  };

  getState = () => this.state;

  get current() {
    return this.clip;
  }

  destroy() {
    this.pause();
  }

  /* ---------------------------------------------------------- controls */

  /** Move the playhead. `scrub` = called repeatedly during a drag (coalesced seeks). */
  seek(t: number, opts: { scrub?: boolean } = {}) {
    const time = clampTime(this.seq, t);
    this.time = time;
    const clip = clipAt(this.seq, time);
    const swapped = this.load(clip);
    if (clip?.kind === "video") this.applyLocal(Math.min(time - clip.start, clip.duration - 0.001), !!opts.scrub && !swapped);
    if (this.playing && swapped && clip?.kind === "video") void this.playVideo();
    this.last = performance.now();
    this.emit();
  }

  play() {
    if (!this.seq.clips.length || this.playing) return;
    if (this.time >= this.seq.duration - 1 / FPS) this.seek(0);
    this.playing = true;
    this.last = performance.now();
    if (this.clip?.kind === "video") void this.playVideo();
    this.raf = requestAnimationFrame(this.tick);
    this.publish();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.video?.pause();
    this.publish();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  /** Frame step (pauses). */
  step(frames: number) {
    this.pause();
    this.seek(snapToFrame(this.time + frames / FPS));
  }

  /* ---------------------------------------------------------- internals */

  private swapping = false;

  /** Point the video element at a clip. Returns true when the source changed. */
  private load(clip: Clip | undefined, force = false): boolean {
    if (clip === this.clip && !force) return false;
    this.clip = clip;
    const v = this.video;
    if (v && clip?.kind === "video") {
      const src = clip.media.type === "video" ? clip.media.scrubSrc ?? clip.media.src : "";
      if (force || !v.currentSrc.endsWith(src)) {
        this.swapping = true;
        v.poster = clip.media.type === "video" ? clip.media.poster : "";
        v.src = src;
        v.load();
        this.swapping = false;
      }
    } else if (v && !v.paused) {
      this.swapping = true;
      v.pause();
      this.swapping = false;
    }
    this.publish();
    return true;
  }

  private applyLocal(local: number, scrub: boolean) {
    const v = this.video;
    if (!v) return;
    if (v.readyState < 1 || (scrub && v.seeking)) {
      this.pending = local;
      return;
    }
    this.pending = null;
    if (Math.abs(v.currentTime - local) > 0.5 / FPS) v.currentTime = local;
  }

  private async playVideo() {
    const v = this.video;
    if (!v) return;
    try {
      await v.play();
    } catch {
      // autoplay refused or source missing: stay paused, keep the UI honest
      if (this.playing && v.paused && v.readyState > 0) this.pause();
    }
  }

  private tick = (now: number) => {
    if (!this.playing) return;
    const clip = this.clip;
    const end = clip ? clip.start + clip.duration : this.seq.duration;
    let t: number;
    if (clip?.kind === "video" && this.video) {
      const v = this.video;
      const local = v.currentTime;
      t = clip.start + local;
      if (v.ended || local >= clip.duration - 0.03) t = end;
    } else {
      t = this.time + (now - this.last) / 1000;
    }
    this.last = now;
    if (t >= end - 1e-3) {
      if (end >= this.seq.duration - 1e-3) {
        if (this.loop) {
          this.seek(0);
          if (this.clip?.kind === "video") void this.playVideo();
          this.raf = requestAnimationFrame(this.tick);
          return;
        }
        this.time = this.seq.duration;
        this.emit();
        this.pause();
        return;
      }
      this.seek(end);
    } else {
      this.time = t;
      this.emit();
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  private emit() {
    for (const cb of this.timeListeners) cb(this.time);
  }

  private publish() {
    const next: TransportState = { playing: this.playing, clipId: this.clip?.id, ready: !!this.video && this.video.readyState > 0 };
    if (next.playing === this.state.playing && next.clipId === this.state.clipId && next.ready === this.state.ready) return;
    this.state = next;
    for (const cb of this.stateListeners) cb();
  }
}
