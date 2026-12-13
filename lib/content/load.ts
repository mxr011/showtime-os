/**
 * Reads, validates and checks every content file. Node only (fs): import from
 * Server Components, generate* functions and scripts, never from client code.
 */
import fs from "node:fs";
import path from "node:path";
import { sampleRecords, validateCatalog, validateDocument, validateProfile, validateTrack, validateWork } from "./schema.ts";
import type { Catalog, DocumentRecord, Profile, Track, Work } from "./types.ts";

export type LoadReport = {
  catalog: Catalog;                 // valid, non-draft records, sorted
  errors: { file: string; issues: string[] }[];
  samples: string[];                // records flagged sample: true
  drafts: string[];
};

/** Production = a Vercel production build, or an explicit --production flag in scripts. */
export const isProductionBuild = () => process.env.VERCEL_ENV === "production";

/** Every local "/media/..." path referenced anywhere in a record. */
export function mediaPaths(record: unknown): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") { if (v.startsWith("/media/")) out.push(v); return; }
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(record);
  return out;
}

function readDir<T>(root: string, sub: string, validate: (d: unknown, file: string) => string[], report: LoadReport): T[] {
  const dir = path.join(root, "content", sub);
  if (!fs.existsSync(dir)) return [];
  const out: T[] = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const rel = `content/${sub}/${file}`;
    let data: unknown;
    try {
      data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    } catch (e) {
      report.errors.push({ file: rel, issues: [`invalid JSON: ${(e as Error).message}`] });
      continue;
    }
    const issues = validate(data, file);
    for (const p of mediaPaths(data)) {
      if (!fs.existsSync(path.join(root, "public", p))) issues.push(`missing file: public${p}`);
    }
    if (issues.length) { report.errors.push({ file: rel, issues }); continue; }
    const rec = data as T & { slug: string; draft?: boolean };
    if (rec.draft) { report.drafts.push(`${sub}/${rec.slug}`); continue; }
    out.push(rec);
  }
  return out;
}

export function loadContent(root: string = process.cwd()): LoadReport {
  const report: LoadReport = {
    catalog: { work: [], documents: [], tracks: [], profile: { name: "", disciplines: [], background: [], skills: [], software: [], experience: [], links: [] } },
    errors: [],
    samples: [],
    drafts: [],
  };
  const work = readDir<Work>(root, "work", validateWork, report).sort((a, b) => a.order - b.order);
  const documents = readDir<DocumentRecord>(root, "documents", validateDocument, report).sort((a, b) => b.date.localeCompare(a.date));
  const tracks = readDir<Track>(root, "music", validateTrack, report);

  const profilePath = path.join(root, "content", "profile.json");
  let profile = report.catalog.profile;
  try {
    const data: unknown = JSON.parse(fs.readFileSync(profilePath, "utf8"));
    const issues = validateProfile(data);
    for (const p of mediaPaths(data)) {
      if (!fs.existsSync(path.join(root, "public", p))) issues.push(`missing file: public${p}`);
    }
    if (issues.length) report.errors.push({ file: "content/profile.json", issues });
    else profile = data as Profile;
  } catch (e) {
    report.errors.push({ file: "content/profile.json", issues: [(e as Error).message] });
  }

  report.catalog = { work, documents, tracks, profile };
  const cross = validateCatalog(report.catalog);
  if (cross.length) report.errors.push({ file: "content/*", issues: cross });
  report.samples = sampleRecords(report.catalog);
  return report;
}

/** For the app: throws with a readable list when content is invalid or samples would ship. */
export function getCatalog(): Catalog {
  const r = loadContent();
  const problems = [...r.errors];
  if (isProductionBuild() && r.samples.length) {
    problems.push({ file: "sample content", issues: r.samples.map((s) => `${s} is sample content and cannot ship to production`) });
  }
  if (problems.length) {
    throw new Error("Invalid content:\n" + problems.map((e) => `  ${e.file}\n    - ${e.issues.join("\n    - ")}`).join("\n"));
  }
  return r.catalog;
}
