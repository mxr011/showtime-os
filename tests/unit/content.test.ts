import { test } from "node:test";
import assert from "node:assert/strict";
import { loadContent } from "../../lib/content/load.ts";
import { sampleRecords, validateTrack, validateWork, validateDocument } from "../../lib/content/schema.ts";
import { buildArchive, findNode } from "../../lib/content/archive.ts";
import { workByCategory, workForApp } from "../../lib/content/queries.ts";
import { parsePrefs, parseSession, DEFAULT_PREFS } from "../../os/persistence.ts";
import { initialSystem, systemReducer } from "../../os/store/system.ts";

const work = () => ({
  slug: "x", title: "X", year: 2025, summary: "s", description: ["d"], role: ["Motion Design"], featured: false, order: 1,
  apps: [{ app: "premiere", category: "Commercials" }], archive: "commercial-work",
  thumbnail: { type: "image", src: "/media/work/x/t.jpg", alt: "a", width: 10, height: 10 },
  media: [{ type: "image", src: "/media/work/x/t.jpg", alt: "a", width: 10, height: 10 }],
  source: { kind: "original" },
});

test("the repository's content is valid", () => {
  const r = loadContent();
  assert.deepEqual(r.errors, []);
  assert.ok(r.catalog.work.length > 0);
});

test("a valid work record passes, and the filename must match the slug", () => {
  assert.deepEqual(validateWork(work(), "x.json"), []);
  assert.ok(validateWork(work(), "y.json").some((i) => i.includes("filename")));
});

test("placements must use the app's own categories", () => {
  const w = { ...work(), apps: [{ app: "premiere", category: "Typography" }] };
  assert.ok(validateWork(w).some((i) => i.includes("not a premiere category")));
});

test("third-party music must be embedded, never self-hosted", () => {
  const t = {
    slug: "t", title: "T", artist: "A", folder: "remixes", category: "Remixes", rights: "embed",
    artwork: { type: "image", src: "/media/a.jpg", alt: "a", width: 1, height: 1 },
    audio: { type: "audio", src: "/media/a.m4a", duration: 10 },
  };
  assert.ok(validateTrack(t).some((i) => i.includes("must not be self-hosted")));
});

test("real documents need Marlon's approval", () => {
  const d = { slug: "d", title: "D", folder: "notes", category: "Notes", format: "notes", date: "2026-01-01", summary: "s", blocks: [{ type: "paragraph", text: "p" }], approved: false };
  assert.ok(validateDocument(d).some((i) => i.includes("approved")));
  assert.deepEqual(validateDocument({ ...d, sample: true }), []);
});

test("sample records are detected for the production guard", () => {
  const r = loadContent();
  const samples = sampleRecords(r.catalog);
  for (const w of r.catalog.work.filter((x) => x.sample)) assert.ok(samples.includes(`work/${w.slug}`));
});

test("queries and the archive are derived from the catalog", () => {
  const c = loadContent().catalog;
  assert.ok(workForApp(c, "premiere").every((w) => w.apps.some((p) => p.app === "premiere")));
  for (const g of workByCategory(c, "after-effects")) assert.ok(g.items.length > 0);
  const tree = buildArchive(c);
  assert.deepEqual(tree.children.map((n) => n.name), ["Applications", "Creative Archive", "Music", "Documents"]);
  const first = c.work[0];
  assert.ok(findNode(tree, `archive/${first.archive}/${first.slug}`));
});

test("preferences parse safely and fall back to defaults", () => {
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs("{nope"), DEFAULT_PREFS);
  const p = parsePrefs(JSON.stringify({ booted: true, identity: "slate", wallpaper: "graphite", sound: false, volume: 0.3 }));
  assert.deepEqual(p, { booted: true, identity: "slate", wallpaper: "graphite", sound: false, volume: 0.3, layout: "taskbar", trash: [], purged: [] });
  assert.equal(parsePrefs(JSON.stringify({ identity: "windows", volume: 7 })).identity, DEFAULT_PREFS.identity);
  assert.equal(parsePrefs(JSON.stringify({ volume: 7 })).volume, DEFAULT_PREFS.volume);
});

test("sessions drop unknown apps and malformed windows", () => {
  const win = { id: "w1", appId: "test-pattern", title: "T", bounds: { x: 0, y: 0, w: 1, h: 1 }, minSize: { w: 1, h: 1 }, maximized: false, minimized: false };
  const raw = JSON.stringify({ windows: [win, { ...win, id: "w2", appId: "gone" }, { id: "bad" }], focusedId: "w1" });
  const s = parseSession(raw, (id) => id === "test-pattern");
  assert.equal(s?.windows.length, 1);
});

test("returning visitors get the short boot; boot completion marks the visit", () => {
  let s = systemReducer(initialSystem, { type: "hydrate", prefs: { ...DEFAULT_PREFS, booted: true } });
  assert.equal(s.returning, true);
  s = systemReducer(systemReducer(initialSystem, { type: "hydrate", prefs: DEFAULT_PREFS }), { type: "bootDone" });
  assert.equal(s.phase, "desktop");
  assert.equal(s.prefs.booted, true);
});
