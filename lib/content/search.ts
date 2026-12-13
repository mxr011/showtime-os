/**
 * System search: one flat index over apps, folders and every record, plus a small scorer.
 * Pure (no React, no DOM) so the overlay, Files and Terminal share it and it is unit-tested.
 */
import { allFiles, type FsFolder } from "./archive.ts";
import type { Catalog } from "./types.ts";

export type SearchKind = "app" | "folder" | "work" | "track" | "document";

export type SearchItem = {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  /** what opening it does */
  open: { appId: string; docId?: string };
  /** lower-cased extra text that should match (client, tags, artist…) */
  keywords: string;
};

export type SearchApp = { id: string; name: string; description: string };

export function buildSearchIndex(c: Catalog, root: FsFolder, apps: readonly SearchApp[]): SearchItem[] {
  const out: SearchItem[] = apps.map((a) => ({
    id: `app:${a.id}`, kind: "app", title: a.name, subtitle: "Application", open: { appId: a.id }, keywords: a.description.toLowerCase(),
  }));
  const folders = (f: FsFolder, trail: string[]) => {
    for (const ch of f.children) {
      if (ch.kind !== "folder") continue;
      out.push({ id: `folder:${ch.id}`, kind: "folder", title: ch.name, subtitle: ["Folder", ...trail].join(" · "), open: { appId: "explorer", docId: ch.id }, keywords: "" });
      folders(ch, [...trail, ch.name]);
    }
  };
  folders(root, []);
  const files = allFiles(root);
  for (const file of files) {
    const slug = file.ref.slug;
    if (file.ref.kind === "work") {
      const w = c.work.find((x) => x.slug === slug);
      if (!w) continue;
      out.push({
        id: `work:${slug}`, kind: "work", title: w.title, subtitle: [w.client, w.year, `.${file.ext}`].filter(Boolean).join(" · "),
        open: { appId: file.opensWith, docId: slug },
        keywords: [w.client, w.summary, ...w.role, ...(w.tags ?? []), ...w.apps.map((a) => a.category), String(w.year)].filter(Boolean).join(" ").toLowerCase(),
      });
    } else if (file.ref.kind === "track") {
      const t = c.tracks.find((x) => x.slug === slug);
      if (!t) continue;
      out.push({
        id: `track:${slug}`, kind: "track", title: t.title, subtitle: [t.artist, t.category].join(" · "), open: { appId: "music", docId: slug },
        keywords: [t.artist, t.category, t.original?.title, t.original?.artist, t.year && String(t.year)].filter(Boolean).join(" ").toLowerCase(),
      });
    } else if (file.ref.kind === "document") {
      const d = c.documents.find((x) => x.slug === slug);
      if (!d) continue;
      out.push({ id: `document:${slug}`, kind: "document", title: d.title, subtitle: [d.category, d.date.slice(0, 4)].join(" · "), open: { appId: "documents", docId: slug }, keywords: [d.summary, d.category].join(" ").toLowerCase() });
    }
  }
  return out;
}

const KIND_ORDER: Record<SearchKind, number> = { app: 0, work: 1, track: 2, document: 3, folder: 4 };

/** Rank: title starts with the query > a title word starts with it > title contains it > keywords contain it. Every word must match. */
export function search(items: readonly SearchItem[], query: string, limit = 24): SearchItem[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    let score = 0;
    let all = true;
    for (const w of words) {
      if (title.startsWith(w)) score += 40;
      else if (title.split(/[\s\-–(),.:]+/).some((t) => t.startsWith(w))) score += 25;
      else if (title.includes(w)) score += 12;
      else if (item.keywords.includes(w) || item.subtitle.toLowerCase().includes(w)) score += 4;
      else { all = false; break; }
    }
    if (all) scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || a.item.title.localeCompare(b.item.title));
  return scored.slice(0, limit).map((s) => s.item);
}
