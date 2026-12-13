/**
 * System sounds, synthesised with Web Audio (no audio files to download).
 * Only ever called from a user gesture, so browsers allow playback.
 * Placeholder sound design: Phase 05 replaces these with designed sounds.
 */
import type { IdentityId } from "../identity";

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(c: AudioContext, out: AudioNode, freq: number, start: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + Math.min(0.6, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(out);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(c: AudioContext, dur: number): AudioBufferSourceNode {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

export function playStartup(identity: IdentityId, volume: number) {
  const c = audio();
  if (!c || volume <= 0) return;
  const t = c.currentTime + 0.02;
  const master = c.createGain();
  master.gain.value = 0.35 * volume;
  master.connect(c.destination);

  if (identity === "kelvin") {
    // a warm chord that brightens as a low-pass opens: tungsten to daylight
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.exponentialRampToValueAtTime(5200, t + 1.6);
    lp.connect(master);
    [196, 246.9, 293.7, 370].forEach((f, i) => tone(c, lp, f, t + i * 0.04, 2.6, 0.18, "triangle"));
  } else if (identity === "slate") {
    // a sync clap: a short band-passed noise crack over a low thump
    const n = noise(c, 0.25);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(bp).connect(g).connect(master);
    n.start(t);
    tone(c, master, 82, t, 0.35, 0.6);
  } else {
    // an airy swell: filtered noise and two slightly detuned low sines
    const n = noise(c, 3);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.linearRampToValueAtTime(1400, t + 1.8);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3);
    n.connect(lp).connect(g).connect(master);
    n.start(t);
    tone(c, master, 110, t, 3, 0.2);
    tone(c, master, 110.8, t, 3, 0.2);
  }
}

/** A quiet tick for notifications. */
export function playNotice(volume: number) {
  const c = audio();
  if (!c || volume <= 0) return;
  const g = c.createGain();
  g.gain.value = 0.25 * volume;
  g.connect(c.destination);
  tone(c, g, 880, c.currentTime, 0.25, 0.3);
}
