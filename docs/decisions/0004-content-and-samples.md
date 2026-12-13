# ADR 0004: Data-driven content, one-way import and sample guard

Date: 2026-12-13 · Status: accepted

## Decision
- Content is JSON validated by a dependency-free schema (`lib/content/schema.ts`), loaded on the server, passed to the client shell, and read by apps only through pure query functions. One `Work` record can appear in several apps (`apps[]` placements, each with the app's own category) and in one Creative Archive folder.
- The Creative Archive is a virtual file system derived from the catalog (`lib/content/archive.ts`), not folders on disk.
- Imports from Project Showtime are opt-in per slug (`content/import/approved.json`), never include drafts or placeholders, and always produce a report.
- Development records carry `sample: true`. They show a SAMPLE badge and production builds (`VERCEL_ENV=production` or `--production`) fail while any exist.
- Music rights are explicit (`owned` = self-hosted, `embed` = authorised player only); documents need `approved: true`.

## Consequences
Adding or removing a project never touches OS or app code. Production cannot ship with sample content by accident. Preview deployments can.
