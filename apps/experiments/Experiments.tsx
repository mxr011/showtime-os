"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useCatalog, useMediaElement, useWindow, type AppProps } from "@/os/api";
import { workByCategory } from "@/lib/content/queries";
import type { Media, Work } from "@/lib/content/types";
import { Icon } from "@/ui/editor/icons";
import { ToolButton } from "@/ui/editor/Panel";
import { WorkInfo } from "@/ui/editor/WorkInfo";
import { useFocusOnMount } from "@/ui/editor/useSize";
import { SampleBadge } from "@/ui/SampleBadge";

/**
 * Experiments: a light table for unreleased and unusual work. Category filter, a grid of
 * pieces (previews loop silently on hover), and a viewer that steps through a piece's media.
 */
export default function Experiments({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const groups = useMemo(() => workByCategory(catalog, "experiments"), [catalog]);
  const [cat, setCat] = useState<string>("all");
  const items = useMemo(() => (cat === "all" ? groups.flatMap((g) => g.items) : groups.find((g) => g.category === cat)?.items ?? []), [groups, cat]);
  const [open, setOpen] = useState<Work | null>(() => (docId ? groups.flatMap((g) => g.items).find((w) => w.slug === docId) ?? null : null));
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);
  const { setTitle } = useWindow(windowId);

  useEffect(() => {
    setTitle(open ? `Experiments · ${open.title}` : "Experiments");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [open?.title]);

  return (
    <div ref={rootRef} tabIndex={-1} className="relative flex h-full min-h-0 flex-col bg-g0 outline-none" data-testid="experiments" data-layout={layout}>
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-3 py-2" role="tablist" aria-label="Categories">
        {[{ category: "all", items: groups.flatMap((g) => g.items) }, ...groups].map((g) => (
          <button
            key={g.category}
            role="tab"
            aria-selected={cat === g.category}
            onClick={() => setCat(g.category)}
            className={`h-7 shrink-0 rounded-full px-3 text-xs ${cat === g.category ? "bg-fg text-g1" : "text-muted hover:bg-g3"}`}
          >
            {g.category === "all" ? "Everything" : g.category}
            <span className="ml-1.5 text-2xs opacity-60">{g.items.length}</span>
          </button>
        ))}
      </div>
      {items.length ? (
        <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3 overflow-y-auto p-3 max-md:grid-cols-1" aria-label="Experiments">
          {items.map((w) => (
            <li key={w.slug}>
              <Tile work={w} onOpen={() => setOpen(w)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="m-auto max-w-sm p-6 text-center text-xs leading-relaxed text-muted">
          Nothing here yet. Explorations, unreleased pieces and creative coding land here once they are approved.
        </div>
      )}
      {open && <Viewer work={open} onClose={() => setOpen(null)} compact={layout === "compact"} />}
    </div>
  );
}

function Tile({ work, onOpen }: { work: Work; onOpen: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const preview = work.preview ?? (work.media.find((m) => m.type === "video") as Extract<Media, { type: "video" }> | undefined);
  const hover = (on: boolean) => {
    const v = videoRef.current;
    if (!v) return;
    if (on && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void v.play().catch(() => {});
    else {
      v.pause();
      v.currentTime = 0;
    }
  };
  return (
    <button
      onClick={onOpen}
      onPointerEnter={() => hover(true)}
      onPointerLeave={() => hover(false)}
      onFocus={() => hover(true)}
      onBlur={() => hover(false)}
      className="group block w-full text-left"
      data-testid={`exp-${work.slug}`}
    >
      <span className="relative block aspect-video overflow-hidden rounded-[3px] bg-g3 ring-accent group-focus-visible:ring-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- thumbnail */}
        <img src={work.thumbnail.src} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        {preview && (
          <video
            ref={videoRef}
            src={preview.src}
            muted
            loop
            playsInline
            preload="none"
            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
            aria-hidden="true"
          />
        )}
      </span>
      <span className="mt-2 flex items-center gap-2">
        <span className="truncate text-xs text-fg">{work.title}</span>
        {work.sample && <SampleBadge />}
        <span className="meta ml-auto text-2xs text-faint">{work.year}</span>
      </span>
      <span className="mt-0.5 line-clamp-2 block text-2xs text-muted">{work.summary}</span>
    </button>
  );
}

function Viewer({ work, onClose, compact }: { work: Work; onClose: () => void; compact: boolean }) {
  const [i, setI] = useState(0);
  const m = work.media[i];
  const videoRef = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useMediaElement(videoRef);
  useEffect(() => boxRef.current?.focus(), []);
  const go = (d: number) => setI((x) => (x + d + work.media.length) % work.media.length);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div
      ref={boxRef}
      tabIndex={-1}
      onKeyDown={onKey}
      className={`absolute inset-0 z-10 flex bg-g0/97 outline-none ${compact ? "flex-col overflow-y-auto" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={work.title}
      data-testid="exp-viewer"
    >
      <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${compact ? "min-h-[50svh]" : ""}`}>
        <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-2">
          <ToolButton label="Close (Esc)" onClick={onClose}>×</ToolButton>
          <span className="truncate text-xs text-fg">{work.title}</span>
          <span className="flex-1" />
          {work.media.length > 1 && (
            <>
              <ToolButton label="Previous" onClick={() => go(-1)}><Icon.stepBack /></ToolButton>
              <span className="meta text-2xs text-muted">{i + 1} / {work.media.length}</span>
              <ToolButton label="Next" onClick={() => go(1)}><Icon.stepFwd /></ToolButton>
            </>
          )}
        </div>
        <div className="grid min-h-0 flex-1 place-items-center bg-black p-2">
          {m.type === "video" ? (
            <video
              key={m.src}
              ref={videoRef}
              src={m.src}
              poster={m.poster}
              controls
              autoPlay={!m.hasAudio}
              muted={!m.hasAudio}
              loop={m.mode !== "film"}
              playsInline
              className="max-h-full max-w-full"
              aria-label={m.alt}
            />
          ) : m.type === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element -- media at its own size
            <img src={m.src} alt={m.alt} className="max-h-full max-w-full object-contain" />
          ) : (
            <iframe src={m.url} title={m.title} className="aspect-video w-full max-w-5xl" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
          )}
        </div>
      </div>
      <aside className={`relative shrink-0 border-line bg-g2 ${compact ? "h-80 border-t" : "w-80 border-l"}`}>
        <WorkInfo work={work} />
      </aside>
    </div>
  );
}
