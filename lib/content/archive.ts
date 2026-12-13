/**
 * The Creative Archive: a virtual file system derived from the catalog.
 * File Explorer renders this tree; opening a file names the app that handles it.
 * Nothing here touches the disk, so adding a record places it in the archive automatically.
 */
import { ARCHIVE_FOLDERS, DOCUMENT_FOLDERS, MUSIC_FOLDERS, type Catalog, type WorkAppId } from "./types.ts";

export type FsFile = {
  kind: "file";
  id: string;                 // stable path-like id, e.g. "archive/commercial-work/foo"
  name: string;
  ext: string;                // what the visitor sees, e.g. "prproj", "aep", "psd", "docx", "wav"
  opensWith: string;          // app id
  ref: { kind: "work" | "document" | "track" | "app"; slug: string };
  sample?: boolean;
};

export type FsFolder = { kind: "folder"; id: string; name: string; children: FsNode[] };
export type FsNode = FsFile | FsFolder;

const EXT: Record<WorkAppId, string> = {
  premiere: "prproj",
  "after-effects": "aep",
  photoshop: "psd",
  illustrator: "ai",
  experiments: "exp",
};

/** The visible app (and extension) a work opens in: its first placement. */
const primaryApp = (apps: { app: WorkAppId }[]) => apps[0].app;

export const APPLICATIONS = [
  { slug: "after-effects", name: "After Effects" },
  { slug: "premiere", name: "Premiere Pro" },
  { slug: "photoshop", name: "Photoshop" },
  { slug: "illustrator", name: "Illustrator" },
] as const;

export function buildArchive(c: Catalog): FsFolder {
  const folder = (id: string, name: string, children: FsNode[]): FsFolder => ({ kind: "folder", id, name, children });

  const applications = folder(
    "applications",
    "Applications",
    APPLICATIONS.map((a) => ({ kind: "file", id: `applications/${a.slug}`, name: a.name, ext: "app", opensWith: a.slug, ref: { kind: "app", slug: a.slug } })),
  );

  const archive = folder(
    "archive",
    "Creative Archive",
    ARCHIVE_FOLDERS.map((f) =>
      folder(
        `archive/${f.slug}`,
        f.label,
        c.work
          .filter((w) => w.archive === f.slug)
          .map((w) => {
            const app = primaryApp(w.apps);
            return { kind: "file", id: `archive/${f.slug}/${w.slug}`, name: w.title, ext: EXT[app], opensWith: app, ref: { kind: "work", slug: w.slug }, sample: w.sample };
          }),
      ),
    ),
  );

  const music = folder(
    "music",
    "Music",
    MUSIC_FOLDERS.map((f) =>
      folder(
        `music/${f.slug}`,
        f.label,
        c.tracks
          .filter((t) => t.folder === f.slug)
          .map((t) => ({ kind: "file", id: `music/${f.slug}/${t.slug}`, name: t.title, ext: t.rights !== "embed" ? "wav" : "link", opensWith: "music", ref: { kind: "track", slug: t.slug }, sample: t.sample })),
      ),
    ),
  );

  const documents = folder(
    "documents",
    "Documents",
    DOCUMENT_FOLDERS.map((f) =>
      folder(
        `documents/${f.slug}`,
        f.label,
        c.documents
          .filter((d) => d.folder === f.slug)
          .map((d) => ({ kind: "file", id: `documents/${f.slug}/${d.slug}`, name: d.title, ext: d.format === "slides" ? "key" : d.format === "pdf" ? "pdf" : "docx", opensWith: "documents", ref: { kind: "document", slug: d.slug }, sample: d.sample })),
      ),
    ),
  );

  return folder("computer", "Computer", [applications, archive, music, documents]);
}

/** Depth-first lookup by id. */
export function findNode(root: FsFolder, id: string): FsNode | undefined {
  if (root.id === id) return root;
  for (const child of root.children) {
    if (child.id === id) return child;
    if (child.kind === "folder") {
      const hit = findNode(child, id);
      if (hit) return hit;
    }
  }
  return undefined;
}

/** Every file in the tree, depth first. */
export function allFiles(root: FsFolder): FsFile[] {
  return root.children.flatMap((c) => (c.kind === "file" ? [c] : allFiles(c)));
}

/** The folders from the root down to (and including) the node's parent folder, or the folder itself. */
export function pathTo(root: FsFolder, id: string): FsFolder[] {
  if (root.id === id) return [root];
  for (const c of root.children) {
    if (c.id === id) return [root];
    if (c.kind === "folder") {
      const sub = pathTo(c, id);
      if (sub.length) return [root, ...sub];
    }
  }
  return [];
}

/** The tree without the files the visitor moved to the Recycle Bin. */
export function withoutTrash(root: FsFolder, trash: readonly string[]): FsFolder {
  if (!trash.length) return root;
  const strip = (f: FsFolder): FsFolder => ({
    ...f,
    children: f.children.filter((c) => !(c.kind === "file" && trash.includes(c.id))).map((c) => (c.kind === "folder" ? strip(c) : c)),
  });
  return strip(root);
}

/** File name as shown in listings: last id segment plus extension. */
export const fileName = (f: FsFile) => `${f.id.split("/").pop()}.${f.ext}`;
