import { test } from "node:test";
import assert from "node:assert/strict";
import { loadContent } from "../../lib/content/load.ts";
import { allFiles, buildArchive, pathTo, withoutTrash } from "../../lib/content/archive.ts";
import { buildSearchIndex, search } from "../../lib/content/search.ts";
import { complete, resolve, run, tokenize, type ShellContext } from "../../lib/terminal/shell.ts";
import { parsePrefs, DEFAULT_PREFS } from "../../os/persistence.ts";
import { initialSystem, systemReducer } from "../../os/store/system.ts";
import { validateTrack } from "../../lib/content/schema.ts";

const catalog = loadContent().catalog;
const root = buildArchive(catalog);
const apps = [
  { id: "explorer", name: "Files", description: "Browse the computer." },
  { id: "music", name: "Music", description: "Listen." },
];
const index = buildSearchIndex(catalog, root, apps);
const ctx: ShellContext = { root, catalog, index, apps, system: { name: "Kelvin", version: "6500", build: "dev" }, now: new Date(2026, 11, 13) };
const firstWork = allFiles(root).find((f) => f.ref.kind === "work")!;

test("search ranks title prefixes first, needs every word, and opens the right app", () => {
  const w = catalog.work[0];
  const hits = search(index, w.title.split(" ")[0]);
  assert.ok(hits.some((h) => h.id === `work:${w.slug}`));
  assert.equal(search(index, "zzzz-nothing").length, 0);
  assert.equal(search(index, "   ").length, 0);
  const files = search(index, "files")[0];
  assert.equal(files.kind, "app");
  const stay = search(index, "rihanna")[0];
  assert.equal(stay?.open.appId, "music");
  assert.equal(stay?.open.docId, "mxr-stay-soul-refix");
});

test("trash hides files from the tree and the reducer adds, restores and empties", () => {
  const t = withoutTrash(root, [firstWork.id]);
  assert.ok(!allFiles(t).some((f) => f.id === firstWork.id));
  assert.equal(allFiles(t).length, allFiles(root).length - 1);
  let s = systemReducer(initialSystem, { type: "trash", ids: [firstWork.id, firstWork.id] });
  assert.deepEqual(s.prefs.trash, [firstWork.id]);
  s = systemReducer(s, { type: "restore", ids: [firstWork.id] });
  assert.deepEqual(s.prefs.trash, []);
  s = systemReducer(systemReducer(s, { type: "trash", ids: ["a", "b"] }), { type: "emptyTrash" });
  assert.deepEqual(s.prefs.trash, []);
  assert.deepEqual(s.prefs.purged, ["a", "b"]);
  assert.deepEqual(parsePrefs(JSON.stringify({ trash: ["a", 3, "a"] })).trash, ["a"]);
  assert.deepEqual(parsePrefs(null).trash, DEFAULT_PREFS.trash);
});

test("pathTo returns the folders above a node", () => {
  assert.deepEqual(pathTo(root, firstWork.id).map((f) => f.id), ["computer", "archive", firstWork.id.split("/").slice(0, 2).join("/")]);
  assert.deepEqual(pathTo(root, "computer").map((f) => f.id), ["computer"]);
});

test("the shell lists, changes folder, opens, removes and completes", () => {
  assert.deepEqual(tokenize(`open "Talk About You" x`), ["open", "Talk About You", "x"]);
  assert.ok(run("ls", "computer", ctx).out.some((l) => l.text === "archive/"));
  const cd = run("cd archive/commercial-work", "computer", ctx);
  assert.equal(cd.cwd, "archive/commercial-work");
  assert.equal(run("cd ..", cd.cwd, ctx).cwd, "archive");
  assert.equal(run("cd /", cd.cwd, ctx).cwd, "computer");
  assert.equal(run("pwd", "music/remixes", ctx).out[0].text, "/music/remixes");
  assert.equal(run("cd nowhere", "computer", ctx).out[0].tone, "error");
  assert.equal(resolve(root, "computer", "Creative Archive")?.id, "archive");
  const open = run(`open /${firstWork.id}`, "computer", ctx);
  assert.deepEqual(open.action, { type: "open", appId: firstWork.opensWith, docId: firstWork.ref.slug });
  assert.deepEqual(run("open music", "computer", ctx).action, { type: "open", appId: "explorer", docId: "music" });
  assert.deepEqual(run(`rm /${firstWork.id}`, "computer", ctx).action, { type: "trash", ids: [firstWork.id] });
  assert.equal(run("rm /applications/premiere.app", "computer", ctx).out[0].tone, "error");
  assert.equal(run("frobnicate", "computer", ctx).out[0].tone, "error");
  assert.deepEqual(run("clear", "computer", ctx).action, { type: "clear" });
  assert.ok(run("cat /music/remixes/mxr-stay-soul-refix.wav", "computer", ctx).out.some((l) => l.text.includes("Rihanna")));
  assert.equal(complete("he", "computer", ctx).line, "help ");
  assert.equal(complete("cd arc", "computer", ctx).line, "cd archive/");
});

test("a refix must credit the original song", () => {
  const t = { slug: "x", title: "X", artist: "MXR", folder: "remixes", category: "Remixes", artwork: { type: "image", src: "/media/a.jpg", alt: "a", width: 1, height: 1 }, rights: "refix", audio: { type: "audio", src: "/media/a.m4a", duration: 3 } };
  assert.ok(validateTrack(t, "x.json").some((i) => i.includes("credit the original")));
  assert.deepEqual(validateTrack({ ...t, original: { title: "Y", artist: "Z" } }, "x.json"), []);
});
