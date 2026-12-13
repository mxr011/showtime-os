/**
 * Typed, pure queries over a Catalog. Apps read content only through these,
 * never by importing JSON, so content stays independent of rendering.
 */
import { APP_CATEGORIES, type Catalog, type DocumentFolder, type MusicFolder, type Work, type WorkAppId } from "./types.ts";

export function workForApp(c: Catalog, app: WorkAppId): Work[] {
  return c.work.filter((w) => w.apps.some((p) => p.app === app));
}

/** Work for an app grouped by that app's own categories, in category order, empty groups dropped. */
export function workByCategory(c: Catalog, app: WorkAppId): { category: string; items: Work[] }[] {
  const items = workForApp(c, app);
  return (APP_CATEGORIES[app] as readonly string[])
    .map((category) => ({ category, items: items.filter((w) => w.apps.some((p) => p.app === app && p.category === category)) }))
    .filter((g) => g.items.length > 0);
}

export function findWork(c: Catalog, slug: string): Work | undefined {
  return c.work.find((w) => w.slug === slug);
}

export function featuredWork(c: Catalog): Work[] {
  return c.work.filter((w) => w.featured);
}

export function documentsIn(c: Catalog, folder: DocumentFolder) {
  return c.documents.filter((d) => d.folder === folder);
}

export function tracksIn(c: Catalog, folder: MusicFolder) {
  return c.tracks.filter((t) => t.folder === folder);
}

/** Plain-text search across titles, summaries, clients and tags (Phase 04 search builds on this). */
export function searchCatalog(c: Catalog, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hit = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(q));
  return [
    ...c.work.filter((w) => hit(w.title, w.summary, w.client, ...(w.tags ?? []))).map((w) => ({ kind: "work" as const, slug: w.slug, title: w.title })),
    ...c.documents.filter((d) => hit(d.title, d.summary)).map((d) => ({ kind: "document" as const, slug: d.slug, title: d.title })),
    ...c.tracks.filter((t) => hit(t.title, t.artist)).map((t) => ({ kind: "track" as const, slug: t.slug, title: t.title })),
  ];
}
