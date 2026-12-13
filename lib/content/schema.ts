/**
 * Dependency-free content validator. Pure functions: every check returns a list of
 * human-readable issues (empty = valid). File existence is checked in load.ts.
 */
import {
  APP_CATEGORIES,
  ARCHIVE_FOLDERS,
  DOCUMENT_FOLDERS,
  MUSIC_FOLDERS,
  WORK_APPS,
  type Catalog,
} from "./types.ts";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SRC = /^(\/media\/[^\s]+|https:\/\/[^\s]+)$/;

class Issues {
  list: string[] = [];
  add(msg: string) { this.list.push(msg); }
  req(cond: boolean, msg: string) { if (!cond) this.add(msg); }
}

function checkSrc(v: unknown, at: string, i: Issues) {
  i.req(isStr(v) && SRC.test(v), `${at}: must be "/media/..." or an https URL`);
}

function checkImage(v: unknown, at: string, i: Issues) {
  if (!isObj(v) || v.type !== "image") return i.add(`${at}: must be an image`);
  checkSrc(v.src, `${at}.src`, i);
  i.req(isStr(v.alt), `${at}.alt is required`);
  i.req(isNum(v.width) && isNum(v.height) && v.width > 0 && v.height > 0, `${at}: real width/height required`);
}

function checkVideo(v: Obj, at: string, i: Issues) {
  checkSrc(v.src, `${at}.src`, i);
  checkSrc(v.poster, `${at}.poster`, i);
  if (v.mobileSrc !== undefined) checkSrc(v.mobileSrc, `${at}.mobileSrc`, i);
  if (v.scrubSrc !== undefined) checkSrc(v.scrubSrc, `${at}.scrubSrc`, i);
  if (v.peaks !== undefined) checkSrc(v.peaks, `${at}.peaks`, i);
  if (v.duration !== undefined) i.req(isNum(v.duration) && v.duration > 0, `${at}.duration must be a positive number`);
  i.req(isStr(v.alt), `${at}.alt is required`);
  i.req(isNum(v.width) && isNum(v.height), `${at}: real width/height required`);
  if (v.mode !== undefined) i.req(v.mode === "loop" || v.mode === "film", `${at}.mode must be "loop" or "film"`);
}

function checkEmbed(v: Obj, at: string, i: Issues) {
  i.req(isStr(v.url) && String(v.url).startsWith("https://"), `${at}.url must be https`);
  checkSrc(v.poster, `${at}.poster`, i);
  i.req(isStr(v.title), `${at}.title is required`);
  i.req(isNum(v.width) && isNum(v.height), `${at}: real width/height required`);
}

function checkMedia(v: unknown, at: string, i: Issues) {
  if (!isObj(v)) return i.add(`${at}: must be a media object`);
  if (v.type === "image") return checkImage(v, at, i);
  if (v.type === "video") return checkVideo(v, at, i);
  if (v.type === "embed") return checkEmbed(v, at, i);
  i.add(`${at}.type must be image | video | embed`);
}

function checkBase(d: Obj, file: string, i: Issues) {
  i.req(isStr(d.slug) && SLUG.test(String(d.slug)), "slug must be lowercase-kebab-case");
  if (file) i.req(`${d.slug}.json` === file, `slug "${String(d.slug)}" must match filename ${file}`);
  i.req(isStr(d.title), "title is required");
  if (d.sample !== undefined) i.req(typeof d.sample === "boolean", "sample must be boolean");
  if (d.draft !== undefined) i.req(typeof d.draft === "boolean", "draft must be boolean");
}

export function validateWork(d: unknown, file = ""): string[] {
  const i = new Issues();
  if (!isObj(d)) return ["not an object"];
  checkBase(d, file, i);
  i.req(isNum(d.year) && d.year >= 1990 && d.year <= 2100, "year must be a number");
  i.req(isStr(d.summary) && String(d.summary).length <= 200, "summary is required (≤ 200 chars)");
  i.req(isStrArr(d.description), "description must be a list of paragraphs");
  i.req(isStrArr(d.role) && (d.role as string[]).length > 0, "role must list at least one role");
  if (d.client !== undefined) i.req(isStr(d.client), "client must be a string");
  i.req(typeof d.featured === "boolean", "featured must be boolean");
  i.req(isNum(d.order), "order must be a number");
  i.req(ARCHIVE_FOLDERS.some((f) => f.slug === d.archive), `archive must be one of ${ARCHIVE_FOLDERS.map((f) => f.slug).join(", ")}`);
  if (!Array.isArray(d.apps) || d.apps.length === 0) i.add("apps must place the work in at least one app");
  else d.apps.forEach((p, n) => {
    if (!isObj(p) || !(WORK_APPS as readonly unknown[]).includes(p.app)) return i.add(`apps[${n}].app must be one of ${WORK_APPS.join(", ")}`);
    const cats = APP_CATEGORIES[p.app as keyof typeof APP_CATEGORIES] as readonly string[];
    i.req(cats.includes(String(p.category)), `apps[${n}].category "${String(p.category)}" is not a ${String(p.app)} category (${cats.join(", ")})`);
  });
  checkImage(d.thumbnail, "thumbnail", i);
  if (d.preview !== undefined) {
    if (isObj(d.preview) && d.preview.type === "video") checkVideo(d.preview, "preview", i);
    else i.add("preview must be a video");
  }
  if (!Array.isArray(d.media) || d.media.length === 0) i.add("media must contain at least one item");
  else d.media.forEach((m, n) => checkMedia(m, `media[${n}]`, i));
  if (d.layers !== undefined) i.req(isStrArr(d.layers), "layers must be a list of names");
  if (d.tags !== undefined) i.req(isStrArr(d.tags), "tags must be a list of strings");
  if (!isObj(d.source)) i.add('source is required ({"kind":"original"} or an import record)');
  else if (d.source.kind === "import") {
    i.req(d.source.repo === "project-showtime" && isStr(d.source.slug) && isStr(d.source.importedAt), "source import record is incomplete");
  } else i.req(d.source.kind === "original", 'source.kind must be "original" or "import"');
  return i.list;
}

export function validateDocument(d: unknown, file = ""): string[] {
  const i = new Issues();
  if (!isObj(d)) return ["not an object"];
  checkBase(d, file, i);
  i.req(DOCUMENT_FOLDERS.some((f) => f.slug === d.folder), "folder must be concepts | strategies | notes");
  i.req(["word", "slides", "pdf", "notes", "brief"].includes(String(d.format)), "format must be word | slides | pdf | notes | brief");
  i.req(isStr(d.date) && !Number.isNaN(Date.parse(String(d.date))), "date must be an ISO date");
  i.req(isStr(d.summary), "summary is required");
  i.req(Array.isArray(d.blocks) && d.blocks.length > 0, "blocks must contain the document body");
  i.req(typeof d.approved === "boolean", "approved must be boolean");
  if (d.sample !== true) i.req(d.approved === true, "real documents need approved: true before they can be shown");
  return i.list;
}

export function validateTrack(d: unknown, file = ""): string[] {
  const i = new Issues();
  if (!isObj(d)) return ["not an object"];
  checkBase(d, file, i);
  i.req(isStr(d.artist), "artist is required");
  i.req(MUSIC_FOLDERS.some((f) => f.slug === d.folder), "folder must be productions | remixes | dj-sets");
  checkImage(d.artwork, "artwork", i);
  if (d.rights === "owned" || d.rights === "refix") {
    if (!isObj(d.audio)) i.add(`rights "${d.rights}" needs an audio file`);
    else { checkSrc(d.audio.src, "audio.src", i); i.req(isNum(d.audio.duration), "audio.duration is required"); }
    i.req(d.embed === undefined, "self-hosted tracks are not embedded");
    if (d.rights === "refix") i.req(isObj(d.original) && isStr(d.original.title) && isStr(d.original.artist), 'rights "refix" must credit the original: { title, artist }');
  } else if (d.rights === "embed") {
    if (!isObj(d.embed)) i.add('rights "embed" needs an authorised embed');
    else checkEmbed(d.embed, "embed", i);
    i.req(d.audio === undefined, "third-party material must not be self-hosted: use an embed");
  } else i.add('rights must be "owned", "refix" or "embed"');
  return i.list;
}

export function validateProfile(d: unknown): string[] {
  const i = new Issues();
  if (!isObj(d)) return ["not an object"];
  i.req(isStr(d.name), "name is required");
  for (const k of ["disciplines", "background", "skills", "software"]) i.req(isStrArr(d[k]), `${k} must be a list of strings`);
  i.req(Array.isArray(d.experience), "experience must be a list");
  i.req(Array.isArray(d.links), "links must be a list");
  if (d.portrait !== undefined) checkImage(d.portrait, "portrait", i);
  if (d.photos !== undefined) {
    if (!Array.isArray(d.photos)) i.add("photos must be a list");
    else d.photos.forEach((m, n) => checkImage(m, `photos[${n}]`, i));
  }
  if (d.photoCredit !== undefined) i.req(isStr(d.photoCredit), "photoCredit must be a string");
  return i.list;
}

/** Cross-record rules: unique slugs per collection, unique work order. */
export function validateCatalog(c: Catalog): string[] {
  const issues: string[] = [];
  const dupes = (xs: string[]) => xs.filter((x, n) => xs.indexOf(x) !== n);
  for (const [name, list] of [["work", c.work], ["documents", c.documents], ["tracks", c.tracks]] as const) {
    for (const s of new Set(dupes(list.map((r) => r.slug)))) issues.push(`${name}: duplicate slug "${s}"`);
  }
  for (const o of new Set(dupes(c.work.map((w) => String(w.order))))) issues.push(`work: duplicate order ${o}`);
  return issues;
}

/** Records that must never reach production. */
export function sampleRecords(c: Catalog): string[] {
  const out: string[] = [];
  for (const w of c.work) if (w.sample && !w.draft) out.push(`work/${w.slug}`);
  for (const d of c.documents) if (d.sample && !d.draft) out.push(`documents/${d.slug}`);
  for (const t of c.tracks) if (t.sample && !t.draft) out.push(`music/${t.slug}`);
  if (c.profile.sample) out.push("profile");
  return out;
}
