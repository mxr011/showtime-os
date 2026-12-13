/**
 * Fill `duration` and `hasAudio` on every local video in content/work/*.json from the file itself (ffprobe),
 * and write a real waveform (`<file>.peaks.json`, PEAKS_PER_SECOND points per second) for each main video with sound.
 * Timelines use these to lay out clips before any metadata loads. Facts only: values come from the media.
 * Run after every import (the import copies records as they are in the source).
 *
 *   npm run probe:media            write changes
 *   npm run probe:media -- --check exit 1 if any record is missing or out of date (no writes)
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const check = process.argv.includes("--check");
const dir = path.join(root, "content/work");

function probe(file: string) {
  const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", file], { encoding: "utf8" });
  const j = JSON.parse(out) as { format: { duration: string }; streams: { codec_type: string }[] };
  return { duration: Math.round(Number(j.format.duration) * 1000) / 1000, hasAudio: j.streams.some((s) => s.codec_type === "audio") };
}

const PEAKS_PER_SECOND = 20;

function peaks(file: string): { pps: number; peaks: number[] } {
  const rate = 8000;
  const pcm = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", String(rate), "-f", "s16le", "-"], { maxBuffer: 1 << 28 });
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
  const k = rate / PEAKS_PER_SECOND;
  const out: number[] = [];
  for (let i = 0; i < samples.length; i += k) {
    let m = 0;
    for (let j = i; j < Math.min(i + k, samples.length); j++) m = Math.max(m, Math.abs(samples[j]));
    out.push(Math.round((m / 32768) * 1000) / 1000);
  }
  return { pps: PEAKS_PER_SECOND, peaks: out };
}

let changed = 0;
for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const p = path.join(dir, name);
  const rec = JSON.parse(fs.readFileSync(p, "utf8"));
  const videos = [...(rec.media ?? []), ...(rec.preview ? [rec.preview] : [])].filter((m: { type: string; src: string }) => m.type === "video" && m.src.startsWith("/"));
  let dirty = false;
  for (const v of videos) {
    const file = path.join(root, "public", v.src);
    if (!fs.existsSync(file)) continue;
    const { duration, hasAudio } = probe(file);
    if (v.duration !== duration || v.hasAudio !== hasAudio) {
      v.duration = duration;
      v.hasAudio = hasAudio;
      dirty = true;
    }
    const isMain = rec.media.includes(v);
    const peaksSrc = v.src.replace(/\.mp4$/, ".peaks.json");
    if (isMain && hasAudio && (v.peaks !== peaksSrc || !fs.existsSync(path.join(root, "public", peaksSrc)))) {
      if (!check) fs.writeFileSync(path.join(root, "public", peaksSrc), JSON.stringify(peaks(file)));
      v.peaks = peaksSrc;
      dirty = true;
    }
  }
  if (dirty) {
    changed++;
    console.log(`${check ? "✗ out of date" : "✓ updated"}  ${name}`);
    if (!check) fs.writeFileSync(p, JSON.stringify(rec, null, 2) + "\n");
  }
}
// music: owned audio gets its real duration and a waveform
const musicDir = path.join(root, "content/music");
for (const name of fs.existsSync(musicDir) ? fs.readdirSync(musicDir).filter((f) => f.endsWith(".json")).sort() : []) {
  const p = path.join(musicDir, name);
  const rec = JSON.parse(fs.readFileSync(p, "utf8"));
  const a = rec.audio;
  if (!a || !a.src?.startsWith("/")) continue;
  const file = path.join(root, "public", a.src);
  if (!fs.existsSync(file)) continue;
  const { duration } = probe(file);
  const peaksSrc = a.src.replace(/\.\w+$/, ".peaks.json");
  let dirty = false;
  if (a.duration !== duration) {
    a.duration = duration;
    dirty = true;
  }
  if (a.peaks !== peaksSrc || !fs.existsSync(path.join(root, "public", peaksSrc))) {
    if (!check) fs.writeFileSync(path.join(root, "public", peaksSrc), JSON.stringify(peaks(file)));
    a.peaks = peaksSrc;
    dirty = true;
  }
  if (dirty) {
    changed++;
    console.log(`${check ? "✗ out of date" : "✓ updated"}  music/${name}`);
    if (!check) fs.writeFileSync(p, JSON.stringify(rec, null, 2) + "\n");
  }
}

console.log(changed ? `${changed} record(s) ${check ? "need probing" : "updated"}` : "All video durations up to date");
if (check && changed) process.exit(1);
