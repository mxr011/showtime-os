import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSequence, clipAt, fileName, fitZoom, nextEdit, prevEdit, rulerStep, timecode } from "../../lib/edit/sequence.ts";
import type { Media } from "../../lib/content/types.ts";

const v = (src: string, duration?: number, hasAudio = true): Media => ({ type: "video", src, poster: "/p.jpg", alt: "", width: 1920, height: 1080, duration, hasAudio });
const img: Media = { type: "image", src: "/a/still.jpg", alt: "", width: 1920, height: 1080 };
const embed: Media = { type: "embed", provider: "vimeo", url: "https://player.vimeo.com/video/1", poster: "/p.jpg", title: "x", width: 1920, height: 1080 };

test("buildSequence lays local media end to end and keeps embeds aside", () => {
  const s = buildSequence({ slug: "w", media: [v("/a/one.mp4", 10), img, embed, v("/a/two.mp4", 5.5, false)] });
  assert.deepEqual(s.clips.map((c) => [c.label, c.start, c.duration, c.hasAudio]), [
    ["one.mp4", 0, 10, true],
    ["still.jpg", 10, 4, false],
    ["two.mp4", 14, 5.5, false],
  ]);
  assert.equal(s.duration, 19.5);
  assert.equal(s.linked.length, 1);
  assert.equal(s.linked[0].index, 2);
});

test("clipAt finds the owning clip and clamps", () => {
  const s = buildSequence({ slug: "w", media: [v("/one.mp4", 10), v("/two.mp4", 5)] });
  assert.equal(clipAt(s, 0)?.label, "one.mp4");
  assert.equal(clipAt(s, 9.99)?.label, "one.mp4");
  assert.equal(clipAt(s, 10)?.label, "two.mp4");
  assert.equal(clipAt(s, 99)?.label, "two.mp4");
  assert.equal(clipAt(s, -1)?.label, "one.mp4");
  assert.equal(clipAt(buildSequence({ slug: "e", media: [embed] }), 0), undefined);
});

test("edit navigation", () => {
  const s = buildSequence({ slug: "w", media: [v("/one.mp4", 10), v("/two.mp4", 5)] });
  assert.equal(nextEdit(s, 0), 10);
  assert.equal(nextEdit(s, 10), 15);
  assert.equal(nextEdit(s, 15), 15);
  assert.equal(prevEdit(s, 12), 10);
  assert.equal(prevEdit(s, 10), 0);
  assert.equal(prevEdit(s, 0), 0);
});

test("timecode and helpers", () => {
  assert.equal(timecode(0), "00:00:00:00");
  assert.equal(timecode(97.536), "00:01:37:13");
  assert.equal(timecode(3661.04), "01:01:01:01");
  assert.equal(fileName("/media/work/x/film.mp4?v=2"), "film.mp4");
  assert.ok(Math.abs(fitZoom(100, 1000) - 9.6) < 1e-9);
  assert.equal(rulerStep(50).major, 2);
  assert.equal(rulerStep(5).major, 15);
});
