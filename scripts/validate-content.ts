/**
 * npm run validate             → content is valid and every referenced file exists
 * npm run validate:production  → same, and fails if any sample content would ship
 * A Vercel production build (VERCEL_ENV=production) is treated as --production automatically.
 */
import { loadContent, isProductionBuild } from "../lib/content/load.ts";

const production = process.argv.includes("--production") || isProductionBuild();
const r = loadContent();

const total = r.catalog.work.length + r.catalog.documents.length + r.catalog.tracks.length;
console.log(`Content: ${r.catalog.work.length} work, ${r.catalog.documents.length} documents, ${r.catalog.tracks.length} tracks (${total} records)`);
if (r.drafts.length) console.log(`Drafts (hidden): ${r.drafts.join(", ")}`);
if (r.samples.length) console.log(`SAMPLE content: ${r.samples.join(", ")}`);

let failed = false;
for (const e of r.errors) {
  failed = true;
  console.error(`\n✗ ${e.file}\n  - ${e.issues.join("\n  - ")}`);
}
if (production && r.samples.length) {
  failed = true;
  console.error(`\n✗ Production build blocked: ${r.samples.length} sample record(s) would be published.\n  Replace or remove them (or mark them draft) before releasing.`);
}
if (failed) process.exit(1);
console.log(production ? "✓ Content valid for production" : "✓ Content valid");
