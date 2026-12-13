"use client";
import { useRef, useState } from "react";
import { emptyTrash, restoreFiles, useFullArchive, useTrash, useWindow, type AppProps } from "@/os/api";
import { allFiles, fileName, pathTo, type FsFile } from "@/lib/content/archive";
import { FileIcon } from "@/ui/FileIcon";
import { useFocusOnMount } from "@/ui/editor/useSize";

/**
 * Recycle Bin: files the visitor deleted in Files or Terminal. Nothing is ever really removed:
 * the bin only hides archive entries in this browser, and Restore puts them back where they were.
 * "Empty" hides them for good in this browser (Reset in Settings brings everything back).
 */
export default function RecycleBin({ windowId, layout }: AppProps) {
  const root = useFullArchive();
  const trash = useTrash();
  const { setTitle } = useWindow(windowId);
  const [sel, setSel] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);

  const byId = new Map(allFiles(root).map((f) => [f.id, f]));
  const files = [...trash].reverse().map((id) => byId.get(id)).filter((f): f is FsFile => !!f);
  const [count, setCount] = useState(-1);
  if (count !== files.length) {
    setCount(files.length);
    setTitle(files.length ? `Recycle Bin (${files.length})` : "Recycle Bin");
  }
  const restore = (ids: string[]) => {
    restoreFiles(ids);
    setSel([]);
  };
  const compact = layout === "compact";

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className="flex h-full min-h-0 flex-col bg-g1 outline-none"
      data-testid="recycle-bin"
      data-count={files.length}
      onKeyDown={(e) => {
        if ((e.key === "Delete" || e.key === "Backspace") && sel.length) restore(sel);
        if (e.key === "Escape") setConfirm(false);
        if ((e.ctrlKey || e.metaKey) && e.code === "KeyA") {
          e.preventDefault();
          setSel(files.map((f) => f.id));
        }
      }}
    >
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line bg-g2 px-3 text-xs">
        <FileIcon kind="trash" size={18} />
        <span className="text-muted">{files.length ? `${files.length} ${files.length === 1 ? "item" : "items"}` : "Empty"}</span>
        <span className="ml-auto flex gap-1">
          <button type="button" disabled={!sel.length} onClick={() => restore(sel)} className="rounded-control px-2 py-1 text-fg hover:bg-g4 disabled:text-faint disabled:hover:bg-transparent" data-testid="bin-restore">
            Restore{sel.length > 1 ? ` ${sel.length}` : ""}
          </button>
          <button type="button" disabled={!files.length} onClick={() => restore(files.map((f) => f.id))} className="rounded-control px-2 py-1 text-fg hover:bg-g4 disabled:text-faint disabled:hover:bg-transparent">
            Restore all
          </button>
          <button type="button" disabled={!files.length} onClick={() => setConfirm(true)} className="rounded-control px-2 py-1 text-fg hover:bg-g4 disabled:text-faint disabled:hover:bg-transparent" data-testid="bin-empty">
            Empty
          </button>
        </span>
      </div>

      {confirm && (
        <div role="alertdialog" aria-label="Empty the Recycle Bin" className="flex items-center gap-3 border-b border-line bg-g3 px-3 py-2 text-xs" data-testid="bin-confirm">
          <span className="flex-1 text-fg">
            Empty the Recycle Bin? {files.length === 1 ? "This file" : `These ${files.length} files`} will stay hidden until you reset the computer in Settings.
          </span>
          <button type="button" onClick={() => setConfirm(false)} className="rounded-control px-2 py-1 text-muted hover:bg-g4 hover:text-fg" autoFocus>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              emptyTrash();
              setConfirm(false);
              setSel([]);
            }}
            className="rounded-control bg-accent px-2 py-1 text-accent-fg"
            data-testid="bin-confirm-empty"
          >
            Empty
          </button>
        </div>
      )}

      <div className="selectable min-h-0 flex-1 overflow-y-auto" onPointerDown={(e) => e.target === e.currentTarget && setSel([])}>
        {!files.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <FileIcon kind="trash" size={48} />
            <p className="text-sm text-fg">The Recycle Bin is empty</p>
            <p className="max-w-xs text-xs text-muted">Files you delete in Files or Terminal come here. You can restore them any time.</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="meta text-2xs text-faint">
              <tr>
                <th className="px-3 py-1.5 font-normal">Name</th>
                {!compact && <th className="px-3 py-1.5 font-normal">Original location</th>}
              </tr>
            </thead>
            <tbody role="listbox" aria-multiselectable="true" aria-label="Deleted files">
              {files.map((f) => (
                <tr
                  key={f.id}
                  role="option"
                  aria-selected={sel.includes(f.id)}
                  data-binned={f.id}
                  onClick={(e) => setSel((s) => (e.ctrlKey || e.metaKey ? (s.includes(f.id) ? s.filter((x) => x !== f.id) : [...s, f.id]) : [f.id]))}
                  onDoubleClick={() => restore([f.id])}
                  className={`cursor-default ${sel.includes(f.id) ? "bg-select" : "hover:bg-g3"}`}
                >
                  <td className="flex items-center gap-2 px-3 py-1.5">
                    <FileIcon kind="file" ext={f.ext} size={18} />
                    <span className="truncate text-fg">{f.name}</span>
                    <span className="meta text-2xs text-faint">{fileName(f)}</span>
                  </td>
                  {!compact && <td className="px-3 py-1.5 text-muted">{pathTo(root, f.id).filter((p) => p.id !== "computer").map((p) => p.name).join(" / ")}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
