/**
 * One-way content import from a local checkout of project-showtime.
 *
 *   npm run import:showtime -- --from ../project-showtime          report only + import approved slugs
 *   npm run import:showtime -- --from ../project-showtime --dry    report only, write nothing but the report
 *
 * Rules (see CLAUDE.md, Content):
 * - Reads the source repo, never writes to it. Copies JSON + media; no runtime link back.
 * - Imports ONLY slugs listed in content/import/approved.json.
 * - Never imports drafts or placeholder-tagged records, even if listed.
 * - Validates every media path, reports missing assets, and maps each project to one or more apps.
 * - Always writes content/import/report.md listing every candidate and what it still needs.
 */
import fs from "node:fs";
import path from "node:path";
import { validateWork } from "../lib/content/schema.ts";
import { mediaPaths } from "../lib/content/load.ts";
import type { ArchiveFolder, Placement, Work } from "../lib/content/types.ts";

type SourceProject = {
  slug: string;
  title: string;
  category: "motion-design" | "commercial" | "music" | "experiments";
  year: number;
  summary: string;
  description: string[];
  role: string[];
  client?: string;
  credits?: Work["credits"];
  awards?: Work["awards"];
  featured: boolean;
  order: number;
  thumbnail: Work["thumbnail"];
  preview?: Work["preview"];
  hero: Work["media"][number];
  gallery?: Work["media"];
  tags?: string[];
  links?: Work["links"];
  draft?: boolean;
};

type Approval = string | { slug: string; apps?: Placement[]; archive?: ArchiveFolder };

const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const root = process.cwd();
const from = path.resolve(root, arg("--from") ?? process.env.SHOWTIME_PATH ?? "../project-showtime");
const dry = args.includes("--dry");

const srcDir = path.join(from, "content", "projects");
if (!fs.existsSync(srcDir)) {
  console.error(`✗ No project-showtime checkout at ${from} (expected content/projects/). Pass --from <path>.`);
  process.exit(1);
}

const approvals: Approval[] = JSON.parse(fs.readFileSync(path.join(root, "content/import/approved.json"), "utf8")).approved ?? [];
const approvalFor = (slug: string) => approvals.find((a) => (typeof a === "string" ? a : a.slug) === slug);

/** Suggested placement from the source category and tags; approved.json can override. */
export function suggestApps(p: SourceProject): Placement[] {
  const tags = p.tags ?? [];
  const out: Placement[] = [];
  switch (p.category) {
    case "motion-design":
      out.push({ app: "after-effects", category: "Motion Design" });
      break;
    case "commercial":
      out.push({ app: "premiere", category: "Commercials" }, { app: "after-effects", category: "Commercial Work" });
      break;
    case "music":
      out.push({ app: "premiere", category: "Music Videos" });
      break;
    case "experiments":
      out.push({ app: "after-effects", category: tags.includes("3d") ? "3D" : "Experimental Motion" });
      break;
  }
  const hasFilm = [p.hero, ...(p.gallery ?? [])].some((m) => m.type === "video" && m.mode === "film");
  if (hasFilm && !out.some((o) => o.app === "premiere")) out.push({ app: "premiere", category: tags.includes("social") ? "Social Content" : "Brand Films" });
  return out;
}

export function suggestArchive(p: SourceProject): ArchiveFolder {
  if (p.category === "experiments") return "experiments";
  return p.client ? "commercial-work" : "personal-projects";
}

const remap = (s: string, slug: string) => s.replace(`/media/projects/${slug}/`, `/media/work/${slug}/`);
function remapMedia<T>(v: T, slug: string): T {
  return JSON.parse(JSON.stringify(v), (_k, val) => (typeof val === "string" ? remap(val, slug) : val));
}

type Row = { slug: string; title: string; status: string; needs: string; apps: string; missing: string[] };
const rows: Row[] = [];
let imported = 0;

for (const file of fs.readdirSync(srcDir).filter((f) => f.endsWith(".json")).sort()) {
  const p: SourceProject = JSON.parse(fs.readFileSync(path.join(srcDir, file), "utf8"));
  const tags = p.tags ?? [];
  const missing = mediaPaths(p).filter((m) => !fs.existsSync(path.join(from, "public", m)));
  const approval = approvalFor(p.slug);
  const apps = (typeof approval === "object" && approval.apps) || suggestApps(p);
  const appsLabel = apps.map((a) => `${a.app}: ${a.category}`).join("; ");
  const base = { slug: p.slug, title: p.title, apps: appsLabel, missing };

  if (p.draft) { rows.push({ ...base, status: "excluded", needs: "Draft in Showtime; never imported" }); continue; }
  if (tags.includes("placeholder")) { rows.push({ ...base, status: "excluded", needs: "Development placeholder; never imported" }); continue; }

  const pending = tags.includes("review-pending");
  if (!approval) {
    rows.push({ ...base, status: "candidate", needs: pending ? "Marlon's approval; facts still marked review-pending in Showtime" : "Marlon's approval" });
    continue;
  }
  if (missing.length) { rows.push({ ...base, status: "blocked", needs: "Approved, but media is missing in the source" }); continue; }

  const work: Work = {
    slug: p.slug,
    title: p.title,
    year: p.year,
    summary: p.summary,
    description: p.description,
    role: p.role,
    ...(p.client ? { client: p.client } : {}),
    ...(p.credits ? { credits: p.credits } : {}),
    ...(p.awards ? { awards: p.awards } : {}),
    ...(p.links ? { links: p.links } : {}),
    tags: tags.filter((t) => t !== "review-pending"),
    featured: p.featured,
    order: p.order,
    apps,
    archive: (typeof approval === "object" && approval.archive) || suggestArchive(p),
    thumbnail: remapMedia(p.thumbnail, p.slug),
    ...(p.preview ? { preview: remapMedia(p.preview, p.slug) } : {}),
    media: remapMedia([p.hero, ...(p.gallery ?? [])], p.slug),
    source: { kind: "import", repo: "project-showtime", slug: p.slug, importedAt: new Date().toISOString().slice(0, 10) },
  };
  const issues = validateWork(work, `${p.slug}.json`);
  if (issues.length) { rows.push({ ...base, status: "blocked", needs: `Mapping invalid: ${issues.join("; ")}` }); continue; }

  if (!dry) {
    for (const m of new Set(mediaPaths(p))) {
      const to = path.join(root, "public", remap(m, p.slug));
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(from, "public", m), to);
    }
    fs.writeFileSync(path.join(root, "content/work", `${p.slug}.json`), JSON.stringify(work, null, 2) + "\n");
    imported++;
  }
  rows.push({ ...base, status: dry ? "approved (dry run)" : "imported", needs: pending ? "Imported; facts were review-pending in Showtime" : "None" });
}

const order = ["imported", "approved (dry run)", "blocked", "candidate", "excluded"];
rows.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.slug.localeCompare(b.slug));
const report = [
  "# Import report: project-showtime → OS",
  "",
  `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC from \`${path.relative(root, from) || from}\`. Approved slugs: ${approvals.length}. Imported this run: ${imported}.`,
  "",
  "To approve a project, add its slug to `content/import/approved.json`, then run `npm run import:showtime`.",
  "",
  "| Slug | Title | Status | Needs | Suggested apps | Missing media |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| ${r.slug} | ${r.title} | ${r.status} | ${r.needs} | ${r.apps} | ${r.missing.length ? r.missing.join("<br>") : "none"} |`),
  "",
].join("\n");
fs.writeFileSync(path.join(root, "content/import/report.md"), report);

const count = (s: string) => rows.filter((r) => r.status === s).length;
console.log(`Import: ${count("imported")} imported, ${count("candidate")} awaiting approval, ${count("blocked")} blocked, ${count("excluded")} excluded. Report: content/import/report.md`);
