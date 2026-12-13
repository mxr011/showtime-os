"use client";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { openApp, openSearch, trashFiles, useArchive, useCatalog, useTrash, useWindow, type AppProps } from "@/os/api";
import { fileName, findNode, pathTo, type FsFile, type FsFolder, type FsNode } from "@/lib/content/archive";
import type { Catalog, ImageMedia } from "@/lib/content/types";
import { FileIcon } from "@/ui/FileIcon";
import { SampleBadge } from "@/ui/SampleBadge";
import { useFocusOnMount } from "@/ui/editor/useSize";

type View = "grid" | "list";
const BIN = "__bin__";

/**
 * Files: the whole computer as folders. Double-click or Enter opens (folders here, files in
 * the app that owns them); Backspace goes up; Delete moves files to the Recycle Bin.
 * Everything is derived from the catalog, so a new record appears in its folder automatically.
 */
export default function Explorer({ windowId, docId, layout }: AppProps) {
  const root = useArchive();
  const catalog = useCatalog();
  const trash = useTrash();
  const { setTitle } = useWindow(windowId);
  const compact = layout === "compact";
  const start = docId && findNode(root, docId)?.kind === "folder" ? docId : "computer";
  const [hist, setHist] = useState<{ stack: string[]; i: number }>({ stack: [start], i: 0 });
  const [view, setView] = useState<View>("grid");
  const [filter, setFilter] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);

  const cwd = hist.stack[hist.i];
  const folder = (findNode(root, cwd) as FsFolder | undefined) ?? root;
  const crumbs = [...pathTo(root, folder.id).filter((f) => f.id !== folder.id), folder];
  const items = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? folder.children.filter((c) => c.name.toLowerCase().includes(f) || (c.kind === "file" && fileName(c).includes(f))) : folder.children;
  }, [folder, filter]);

  const [titled, setTitled] = useState("");
  if (titled !== folder.name) {
    setTitled(folder.name);
    setTitle(folder.id === "computer" ? "Files" : `${folder.name} · Files`);
  }

  const go = (id: string) => {
    if (id === BIN) return openApp("recycle-bin");
    if (id === cwd) return;
    setHist((h) => ({ stack: [...h.stack.slice(0, h.i + 1), id], i: h.i + 1 }));
    setSel([]);
    setFilter("");
  };
  const back = () => hist.i > 0 && (setHist((h) => ({ ...h, i: h.i - 1 })), setSel([]));
  const forward = () => hist.i < hist.stack.length - 1 && (setHist((h) => ({ ...h, i: h.i + 1 })), setSel([]));
  const up = () => crumbs.length > 1 && go(crumbs[crumbs.length - 2].id);

  const open = (n: FsNode) => {
    if (n.kind === "folder") return go(n.id);
    openApp(n.opensWith, { docId: n.ref.kind === "app" ? undefined : n.ref.slug });
  };

  const deletable = (ids: string[]) => ids.map((id) => items.find((c) => c.id === id)).filter((n): n is FsFile => n?.kind === "file" && n.ref.kind !== "app");
  const remove = (ids: string[]) => {
    const files = deletable(ids);
    if (!files.length) return;
    trashFiles(files.map((f) => f.id));
    setSel([]);
  };

  const click = (n: FsNode, e: React.MouseEvent) => {
    if (e.shiftKey && anchor) {
      const a = items.findIndex((c) => c.id === anchor);
      const b = items.findIndex((c) => c.id === n.id);
      setSel(items.slice(Math.min(a, b), Math.max(a, b) + 1).map((c) => c.id));
    } else if (e.ctrlKey || e.metaKey) {
      setSel((s) => (s.includes(n.id) ? s.filter((x) => x !== n.id) : [...s, n.id]));
      setAnchor(n.id);
    } else {
      setSel([n.id]);
      setAnchor(n.id);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    const i = items.findIndex((c) => c.id === sel[sel.length - 1]);
    const cols = view === "grid" ? Math.max(1, Math.floor((gridRef.current?.clientWidth ?? 600) / 112)) : 1;
    const move = (d: number) => {
      const n = items[Math.max(0, Math.min(items.length - 1, (i < 0 ? -d : i) + d))];
      if (n) {
        setSel([n.id]);
        setAnchor(n.id);
        gridRef.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(n.id)}"]`)?.scrollIntoView({ block: "nearest" });
      }
    };
    const map: Record<string, () => void> = {
      ArrowRight: () => (view === "grid" ? move(1) : undefined),
      ArrowLeft: () => (view === "grid" ? move(-1) : undefined),
      ArrowDown: () => move(cols),
      ArrowUp: () => move(-cols),
      Enter: () => sel.forEach((id) => { const n = items.find((c) => c.id === id); if (n) open(n); }),
      Backspace: up,
      Delete: () => remove(sel),
    };
    if (e.altKey && e.key === "ArrowLeft") return (e.preventDefault(), back());
    if (e.altKey && e.key === "ArrowRight") return (e.preventDefault(), forward());
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyA") return (e.preventDefault(), setSel(items.map((c) => c.id)));
    const fn = map[e.key];
    if (fn && !e.altKey) {
      e.preventDefault();
      fn();
    }
  };
  const gridRef = useRef<HTMLDivElement>(null);

  const selected = sel.map((id) => items.find((c) => c.id === id)).filter(Boolean) as FsNode[];
  const canDelete = deletable(sel).length > 0;

  return (
    <div ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown} className="flex h-full min-h-0 flex-col bg-g1 outline-none" data-testid="explorer" data-folder={folder.id} data-layout={layout}>
      {/* toolbar */}
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-g2 px-2">
        <NavButton label="Back (Alt+Left)" onClick={back} disabled={hist.i === 0} d="M14 6l-6 6 6 6" />
        <NavButton label="Forward (Alt+Right)" onClick={forward} disabled={hist.i >= hist.stack.length - 1} d="M10 6l6 6-6 6" />
        <NavButton label="Up (Backspace)" onClick={up} disabled={crumbs.length < 2} d="M12 18V6M6 12l6-6 6 6" />
        <nav aria-label="Location" className="ml-1 flex min-w-0 flex-1 items-center overflow-hidden rounded-input border border-line bg-g1 px-2 py-1 text-xs" data-testid="explorer-path">
          {crumbs.map((c, i) => (
            <span key={c.id} className="flex min-w-0 shrink items-center">
              {i > 0 && <span className="px-1 text-faint">/</span>}
              <button type="button" className={`truncate rounded-control px-1 hover:bg-g4 ${i === crumbs.length - 1 ? "text-fg" : "text-muted"}`} onClick={() => go(c.id)} aria-current={i === crumbs.length - 1 ? "location" : undefined}>
                {c.id === "computer" ? "Computer" : c.name}
              </button>
            </span>
          ))}
        </nav>
        {!compact && (
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setFilter("");
              if (e.key === "Enter" && filter.trim() && !items.length) openSearch(filter);
            }}
            placeholder={`Filter ${folder.id === "computer" ? "Computer" : folder.name}`}
            aria-label="Filter this folder"
            className="h-7 w-44 rounded-input border border-line bg-g1 px-2 text-xs text-fg outline-none placeholder:text-faint focus:border-accent/60"
            data-testid="explorer-filter"
          />
        )}
        <div className="ml-1 flex rounded-control border border-line" role="group" aria-label="View">
          {(["grid", "list"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={`h-6 px-2 text-2xs capitalize ${view === v ? "bg-g5 text-fg" : "text-muted hover:text-fg"}`}>
              {v === "grid" ? "Icons" : "List"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* sidebar */}
        {!compact && (
          <nav aria-label="Places" className="w-48 shrink-0 overflow-y-auto border-r border-line bg-g2 py-2 text-xs" data-testid="explorer-sidebar">
            <SideTree node={root} depth={0} cwd={folder.id} go={go} />
            <div className="mx-3 my-2 border-t border-line" />
            <button type="button" onClick={() => go(BIN)} className="flex w-full items-center gap-2 px-3 py-1 text-left text-muted hover:bg-g3 hover:text-fg" data-testid="explorer-bin">
              <FileIcon kind="trash" size={16} />
              Recycle Bin
              {trash.length > 0 && <span className="meta ml-auto text-2xs text-faint">{trash.length}</span>}
            </button>
          </nav>
        )}

        {/* items */}
        <div
          ref={gridRef}
          className="selectable min-h-0 flex-1 overflow-y-auto p-3"
          onPointerDown={(e) => e.target === e.currentTarget && setSel([])}
          role="listbox"
          aria-multiselectable="true"
          aria-label={folder.name}
          data-testid="explorer-items"
        >
          {!items.length && <p className="pt-10 text-center text-xs text-muted">{filter ? `Nothing here matches “${filter}”. Press Enter to search the whole computer.` : "This folder is empty."}</p>}
          {view === "grid" ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1" role="presentation">
              {items.map((n) => (
                <li key={n.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={sel.includes(n.id)}
                    data-node={n.id}
                    onClick={(e) => click(n, e)}
                    onDoubleClick={() => open(n)}
                    className={`flex w-full flex-col items-center gap-1.5 rounded-control p-2 text-center outline-none ${sel.includes(n.id) ? "bg-select" : "hover:bg-g3"}`}
                  >
                    <Thumb node={n} catalog={catalog} size={56} />
                    <span className="line-clamp-2 w-full break-words text-2xs leading-tight text-fg">{n.name}</span>
                    {n.kind === "file" && n.sample && <SampleBadge />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <table className="w-full text-left text-xs" role="presentation">
              <thead className="meta text-2xs text-faint">
                <tr>
                  <th className="px-2 py-1 font-normal">Name</th>
                  <th className="px-2 py-1 font-normal max-md:hidden">Kind</th>
                  <th className="px-2 py-1 font-normal max-md:hidden">Opens in</th>
                </tr>
              </thead>
              <tbody>
                {items.map((n) => (
                  <tr
                    key={n.id}
                    role="option"
                    aria-selected={sel.includes(n.id)}
                    data-node={n.id}
                    onClick={(e) => click(n, e)}
                    onDoubleClick={() => open(n)}
                    className={`cursor-default ${sel.includes(n.id) ? "bg-select" : "hover:bg-g3"}`}
                  >
                    <td className="flex items-center gap-2 px-2 py-1">
                      <Thumb node={n} catalog={catalog} size={18} />
                      <span className="truncate text-fg">{n.kind === "file" ? fileName(n) : n.name}</span>
                      {n.kind === "file" && n.sample && <SampleBadge />}
                    </td>
                    <td className="px-2 py-1 text-muted max-md:hidden">{n.kind === "folder" ? `Folder · ${n.children.length} items` : kindOf(n)}</td>
                    <td className="px-2 py-1 text-muted max-md:hidden">{n.kind === "file" ? appName(n.opensWith) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* status bar */}
      <div className="flex h-7 shrink-0 items-center gap-3 border-t border-line bg-g2 px-3 text-2xs text-muted" data-testid="explorer-status">
        <span>
          {items.length} {items.length === 1 ? "item" : "items"}
          {selected.length > 0 && ` · ${selected.length} selected`}
        </span>
        {selected.length === 1 && selected[0].kind === "file" && <span className="truncate text-faint">{fileName(selected[0])} · opens in {appName(selected[0].opensWith)}</span>}
        <span className="ml-auto flex gap-1">
          {selected.length > 0 && (
            <button type="button" className="rounded-control px-1.5 hover:bg-g4 hover:text-fg" onClick={() => selected.forEach(open)}>
              Open
            </button>
          )}
          {canDelete && (
            <button type="button" className="rounded-control px-1.5 hover:bg-g4 hover:text-fg" onClick={() => remove(sel)} data-testid="explorer-delete">
              Move to Recycle Bin
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

const APP_NAMES: Record<string, string> = {
  premiere: "Premiere Pro", "after-effects": "After Effects", photoshop: "Photoshop", illustrator: "Illustrator",
  experiments: "Experiments", music: "Music", documents: "Documents", explorer: "Files",
};
const appName = (id: string) => APP_NAMES[id] ?? id;

const KIND: Record<string, string> = {
  prproj: "Premiere project", aep: "After Effects project", psd: "Photoshop document", ai: "Illustrator artwork", exp: "Experiment",
  wav: "Audio", link: "Linked audio", docx: "Document", key: "Presentation", pdf: "PDF", app: "Application",
};
const kindOf = (f: FsFile) => KIND[f.ext] ?? f.ext.toUpperCase();

function NavButton({ label, onClick, disabled, d }: { label: string; onClick: () => void; disabled: boolean; d: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className="grid size-7 place-items-center rounded-control text-muted hover:bg-g4 hover:text-fg disabled:text-faint disabled:hover:bg-transparent">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  );
}

function SideTree({ node, depth, cwd, go }: { node: FsFolder; depth: number; cwd: string; go: (id: string) => void }) {
  const folders = node.children.filter((c): c is FsFolder => c.kind === "folder");
  return (
    <ul role={depth ? "group" : "tree"} aria-label={depth ? undefined : "Folders"}>
      {depth === 0 && (
        <li role="treeitem" aria-selected={cwd === node.id}>
          <button type="button" onClick={() => go(node.id)} className={`flex w-full items-center gap-2 px-3 py-1 text-left ${cwd === node.id ? "bg-select text-fg" : "text-muted hover:bg-g3 hover:text-fg"}`}>
            <FileIcon kind="folder" size={16} />
            Computer
          </button>
        </li>
      )}
      {folders.map((f) => (
        <li key={f.id} role="treeitem" aria-selected={cwd === f.id} aria-expanded={f.children.some((c) => c.kind === "folder") ? true : undefined}>
          <button
            type="button"
            onClick={() => go(f.id)}
            className={`flex w-full items-center gap-2 py-1 pr-3 text-left ${cwd === f.id ? "bg-select text-fg" : "text-muted hover:bg-g3 hover:text-fg"}`}
            style={{ paddingLeft: 12 + (depth + 1) * 12 }}
            data-side={f.id}
          >
            <FileIcon kind="folder" size={16} />
            <span className="truncate">{f.name}</span>
          </button>
          {f.children.some((c) => c.kind === "folder") && <SideTree node={f} depth={depth + 1} cwd={cwd} go={go} />}
        </li>
      ))}
    </ul>
  );
}

/** A real thumbnail where the record has one (work, track artwork), otherwise a drawn icon. */
function Thumb({ node, catalog, size }: { node: FsNode; catalog: Catalog; size: number }) {
  if (node.kind === "folder") return <FileIcon kind="folder" size={size} />;
  const img = thumbOf(node, catalog);
  if (img && size > 24)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- file thumbnail
      <img src={img.src} alt="" loading="lazy" width={size} height={size} className="rounded-[3px] bg-g3 object-cover shadow-[0_1px_3px_rgb(0_0_0/0.4)]" style={{ width: size, height: size }} />
    );
  return <FileIcon kind="file" ext={node.ext} size={size} />;
}

function thumbOf(f: FsFile, c: Catalog): ImageMedia | undefined {
  if (f.ref.kind === "work") return c.work.find((w) => w.slug === f.ref.slug)?.thumbnail;
  if (f.ref.kind === "track") return c.tracks.find((t) => t.slug === f.ref.slug)?.artwork;
  return undefined;
}
