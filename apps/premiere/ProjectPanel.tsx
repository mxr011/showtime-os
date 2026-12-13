"use client";
import { useState } from "react";
import type { EmbedMedia, Work } from "@/lib/content/types";
import { buildSequence, shortDuration, timecode } from "@/lib/edit/sequence";
import { Icon } from "@/ui/editor/icons";
import { SampleBadge } from "@/ui/SampleBadge";

/**
 * Project panel in list view: one bin per Premiere category, one sequence per project.
 * The open sequence expands to show its media (local clips and linked films).
 */
export function ProjectPanel({
  groups,
  openSlug,
  onOpen,
  onLinked,
}: {
  groups: { category: string; items: Work[] }[];
  openSlug: string | undefined;
  onOpen: (slug: string) => void;
  onLinked: (m: EmbedMedia) => void;
}) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const toggle = (c: string) =>
    setClosed((s) => {
      const n = new Set(s);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      return n;
    });
  const count = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="pr-project">
      <div className="flex h-6 shrink-0 items-center gap-2 border-b border-line px-2 text-2xs text-faint">
        <span className="meta">Portfolio.prproj</span>
        <span className="flex-1" />
        <span>{count} items</span>
      </div>
      <div className="grid h-6 shrink-0 grid-cols-[1fr_5.5rem_5rem] items-center gap-2 border-b border-line px-2 text-2xs text-faint">
        <span>Name</span>
        <span className="text-right">Duration</span>
        <span className="text-right">Frame size</span>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto py-0.5" role="tree" aria-label="Project bins">
        {groups.map((g) => {
          const open = !closed.has(g.category);
          return (
            <li key={g.category} role="treeitem" aria-expanded={open} aria-selected={false}>
              <button
                className="flex h-6 w-full items-center gap-1.5 px-2 text-left text-xs text-muted hover:bg-g3"
                onClick={() => toggle(g.category)}
              >
                <span className={`inline-block w-2 text-2xs transition-transform ${open ? "rotate-90" : ""}`}>▸</span>
                <span className="text-[#c9a35a]"><Icon.folder /></span>
                <span className="truncate">{g.category}</span>
                <span className="ml-auto text-2xs text-faint">{g.items.length}</span>
              </button>
              {open && (
                <ul role="group">
                  {g.items.map((w) => (
                    <SequenceRow key={w.slug} work={w} open={w.slug === openSlug} onOpen={onOpen} onLinked={onLinked} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SequenceRow({ work, open, onOpen, onLinked }: { work: Work; open: boolean; onOpen: (s: string) => void; onLinked: (m: EmbedMedia) => void }) {
  const seq = buildSequence(work);
  return (
    <li role="treeitem" aria-selected={open} aria-expanded={open}>
      <button
        className={`grid h-6 w-full grid-cols-[1fr_5.5rem_5rem] items-center gap-2 pr-2 pl-6 text-left text-xs ${open ? "bg-select text-fg" : "text-fg/90 hover:bg-g3"}`}
        onClick={() => onOpen(work.slug)}
        data-testid={`pr-seq-${work.slug}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 text-[#a99be0]"><Icon.sequence /></span>
          <span className="truncate">{work.title}</span>
          {work.sample && <SampleBadge />}
        </span>
        <span className="meta text-right text-2xs text-muted">{seq.clips.length ? timecode(seq.duration) : "linked"}</span>
        <span className="meta text-right text-2xs text-faint">{seq.width}×{seq.height}</span>
      </button>
      {open && (
        <ul role="group" className="pb-1">
          {seq.clips.map((c) => (
            <li key={c.id} className="flex h-5 items-center gap-1.5 pr-2 pl-11 text-2xs text-muted">
              <span className="shrink-0">{c.kind === "video" ? <Icon.film /> : <Icon.image />}</span>
              <span className="truncate">{c.label}</span>
              <span className="meta ml-auto text-faint">{shortDuration(c.duration)}</span>
            </li>
          ))}
          {seq.linked.map((l) => (
            <li key={l.index}>
              <button
                className="flex h-5 w-full items-center gap-1.5 pr-2 pl-11 text-left text-2xs text-muted hover:bg-g3 hover:text-fg"
                onClick={() => onLinked(l.media)}
                title="Play from host"
              >
                <span className="shrink-0"><Icon.link /></span>
                <span className="truncate">{l.media.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
