/**
 * Global media session: only one audible source plays at a time.
 * Apps register their <video>/<audio> elements through useMediaElement (os/api.ts).
 * - claim(): a source that starts playing with sound pauses the previous one.
 * - Visibility: video in a hidden/minimised window is paused; the music player's
 *   audio is registered as "background" and keeps playing.
 * Phase 02/03 build the players on top of this; Phase 01 ships the contract.
 */
type Entry = { el: HTMLMediaElement; background: boolean };

const entries = new Map<HTMLMediaElement, Entry>();
let current: HTMLMediaElement | null = null;

export const MediaSession = {
  register(el: HTMLMediaElement, opts: { background?: boolean } = {}) {
    entries.set(el, { el, background: !!opts.background });
    const onPlay = () => MediaSession.claim(el);
    el.addEventListener("play", onPlay);
    return () => {
      el.removeEventListener("play", onPlay);
      entries.delete(el);
      if (current === el) current = null;
    };
  },

  claim(el: HTMLMediaElement) {
    if (el.muted) return; // silent loops never interrupt audio
    if (current && current !== el && !current.paused) current.pause();
    current = el;
  },

  /** Called by the window manager when a window is hidden: pause foreground media inside it. */
  pauseWithin(root: Element) {
    for (const { el, background } of entries.values()) {
      if (!background && root.contains(el) && !el.paused) el.pause();
    }
  },

  get current() {
    return current;
  },
};
