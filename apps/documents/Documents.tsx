"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useCatalog, useWindow, type AppProps } from "@/os/api";
import { DOCUMENT_FOLDERS, type DocumentBlock, type DocumentFolder, type DocumentRecord } from "@/lib/content/types";
import { ToolButton } from "@/ui/editor/Panel";
import { Icon } from "@/ui/editor/icons";
import { useFocusOnMount } from "@/ui/editor/useSize";
import { SampleBadge } from "@/ui/SampleBadge";

type Filter = DocumentFolder | "all";

const FORMAT_LABEL: Record<DocumentRecord["format"], string> = { word: "Document", slides: "Presentation", pdf: "PDF", notes: "Note", brief: "Brief" };

/**
 * Documents: a file browser and reader. Pages for documents, briefs and notes; a deck view
 * with a thumbnail rail for presentations. Text is selectable.
 */
export default function Documents({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const docs = catalog.documents;
  const [filter, setFilter] = useState<Filter>("all");
  const shown = useMemo(() => (filter === "all" ? docs : docs.filter((d) => d.folder === filter)), [docs, filter]);
  const [slug, setSlug] = useState<string | null>(docId && docs.some((d) => d.slug === docId) ? docId : (docs[0]?.slug ?? null));
  const doc = docs.find((d) => d.slug === slug) ?? null;
  const [zoom, setZoom] = useState(1);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);
  const { setTitle } = useWindow(windowId);
  const compact = layout === "compact";
  const [showList, setShowList] = useState(!docId);

  useEffect(() => {
    setTitle(doc ? `Documents · ${doc.title}` : "Documents");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [doc?.title]);

  const open = (s: string) => {
    setSlug(s);
    setShowList(false);
  };

  const sidebar = (
    <nav className={compact ? "flex shrink-0 gap-1 overflow-x-auto border-b border-line p-2" : "w-44 shrink-0 border-r border-line bg-g2 p-2"} aria-label="Folders">
      {[{ slug: "all" as const, label: "All documents" }, ...DOCUMENT_FOLDERS].map((f) => {
        const n = f.slug === "all" ? docs.length : docs.filter((d) => d.folder === f.slug).length;
        return (
          <button
            key={f.slug}
            onClick={() => {
              setFilter(f.slug);
              setShowList(true);
            }}
            aria-current={filter === f.slug ? "page" : undefined}
            className={`flex h-7 shrink-0 items-center gap-2 rounded-control px-2 text-left text-xs ${compact ? "" : "w-full"} ${filter === f.slug ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
          >
            <span className="text-[#c9a35a]"><Icon.folder /></span>
            <span className="truncate">{f.label}</span>
            <span className="ml-auto text-2xs text-faint">{n}</span>
          </button>
        );
      })}
    </nav>
  );

  const list = (
    <ul className={`min-h-0 overflow-y-auto ${compact ? "flex-1" : "w-64 shrink-0 border-r border-line"}`} aria-label="Documents" data-testid="doc-list">
      {shown.map((d) => (
        <li key={d.slug}>
          <button
            onClick={() => open(d.slug)}
            aria-current={d.slug === slug ? "true" : undefined}
            className={`block w-full border-b border-line px-3 py-2.5 text-left ${d.slug === slug ? "bg-select" : "hover:bg-g3"}`}
            data-testid={`doc-${d.slug}`}
          >
            <span className="flex items-center gap-2">
              <FormatIcon format={d.format} />
              <span className="truncate text-xs text-fg">{d.title}</span>
              {d.sample && <SampleBadge />}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-2xs text-muted">{d.summary}</span>
            <span className="meta mt-1 block text-2xs text-faint">
              {FORMAT_LABEL[d.format]} · {formatDate(d.date)}
            </span>
          </button>
        </li>
      ))}
      {!shown.length && <li className="p-4 text-xs text-muted">Nothing in this folder yet.</li>}
    </ul>
  );

  const reader = doc ? (
    doc.format === "slides" ? (
      <SlideDeck key={doc.slug} doc={doc} compact={compact} />
    ) : (
      <div className="min-h-0 flex-1 overflow-auto bg-g0 p-6 max-md:p-2" data-testid="doc-reader">
        <article
          className={`selectable mx-auto max-w-[44rem] origin-top rounded-[2px] px-14 py-12 shadow-[0_2px_12px_rgb(0_0_0/0.4)] max-md:px-5 max-md:py-6 ${doc.format === "notes" ? "bg-[#f3ecd6] text-[#2b2618]" : "bg-[#fbfaf7] text-[#1c1c1f]"}`}
          style={{ zoom }}
        >
          {doc.sample && <SampleBadge className="mb-4" />}
          <p className="meta mb-6 text-2xs text-[#76767c]">
            {doc.category} · {formatDate(doc.date)}
          </p>
          {doc.blocks.map((b, i) => (
            <Block key={i} block={b} />
          ))}
        </article>
      </div>
    )
  ) : (
    <p className="m-auto text-xs text-muted">No document selected</p>
  );

  const toolbar = doc && doc.format !== "slides" && !compact && (
    <div className="flex h-8 shrink-0 items-center gap-1 border-b border-line px-2 text-xs text-muted">
      <span className="truncate text-fg">{doc.title}</span>
      <span className="text-faint">· {FORMAT_LABEL[doc.format]}</span>
      <span className="flex-1" />
      <ToolButton label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))}>−</ToolButton>
      <span className="meta w-10 text-center text-2xs">{Math.round(zoom * 100)}%</span>
      <ToolButton label="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}>+</ToolButton>
    </div>
  );

  if (compact) {
    return (
      <div ref={rootRef} tabIndex={-1} className="flex h-full min-h-0 flex-col bg-g1 outline-none" data-testid="documents" data-layout="compact">
        {sidebar}
        {showList || !doc ? (
          list
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <button className="h-9 shrink-0 border-b border-line px-3 text-left text-xs text-accent" onClick={() => setShowList(true)}>
              ‹ All documents
            </button>
            {reader}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="flex h-full min-h-0 bg-g1 outline-none" data-testid="documents" data-layout="desktop" data-doc={doc?.slug ?? ""}>
      {sidebar}
      {list}
      <div className="flex min-w-0 flex-1 flex-col">
        {toolbar}
        {reader}
      </div>
    </div>
  );
}

function Block({ block: b }: { block: DocumentBlock }) {
  switch (b.type) {
    case "heading": {
      const L = b.level ?? 2;
      const cls = L === 1 ? "mb-5 text-[2rem] leading-tight font-semibold tracking-tight" : L === 2 ? "mt-8 mb-3 text-lg font-semibold" : "mt-6 mb-2 text-sm font-semibold";
      return L === 1 ? <h1 className={cls}>{b.text}</h1> : L === 2 ? <h2 className={cls}>{b.text}</h2> : <h3 className={cls}>{b.text}</h3>;
    }
    case "paragraph":
      return <p className="mb-4 text-[0.9375rem] leading-relaxed">{b.text}</p>;
    case "list": {
      const items = b.items.map((it, i) => <li key={i} className="mb-1.5 pl-1">{it}</li>);
      return b.ordered ? <ol className="mb-4 list-decimal pl-6 text-[0.9375rem] leading-relaxed">{items}</ol> : <ul className="mb-4 list-disc pl-6 text-[0.9375rem] leading-relaxed">{items}</ul>;
    }
    case "quote":
      return (
        <blockquote className="my-6 border-l-2 border-[#e3a25d] pl-4 text-[0.9375rem] italic opacity-80">
          {b.text}
          {b.cite && <cite className="mt-1 block text-xs not-italic">{b.cite}</cite>}
        </blockquote>
      );
    case "image":
      return (
        <figure className="my-6">
          {/* eslint-disable-next-line @next/next/no-img-element -- document figure */}
          <img src={b.image.src} alt={b.image.alt} width={b.image.width} height={b.image.height} className="h-auto w-full" loading="lazy" />
          {b.image.caption && <figcaption className="mt-1.5 text-xs opacity-70">{b.image.caption}</figcaption>}
        </figure>
      );
    case "slide":
      return (
        <section className="my-6 border-t border-black/10 pt-4">
          <h2 className="text-lg font-semibold">{b.title}</h2>
          {b.body && <p className="mt-2 text-[0.9375rem] leading-relaxed">{b.body}</p>}
        </section>
      );
  }
}

function SlideDeck({ doc, compact }: { doc: DocumentRecord; compact: boolean }) {
  const slides = doc.blocks.filter((b): b is Extract<DocumentBlock, { type: "slide" }> => b.type === "slide");
  const [i, setI] = useState(0);
  const s = slides[i];
  const go = (d: number) => setI((x) => Math.min(slides.length - 1, Math.max(0, x + d)));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") go(1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    else if (e.key === "Home") setI(0);
    else if (e.key === "End") setI(slides.length - 1);
    else return;
    e.preventDefault();
  };
  return (
    <div className="flex min-h-0 flex-1" onKeyDown={onKey} data-testid="doc-deck" data-slide={i + 1}>
      {!compact && (
        <ol className="w-40 shrink-0 space-y-2 overflow-y-auto border-r border-line bg-g2 p-2" aria-label="Slides">
          {slides.map((sl, n) => (
            <li key={n}>
              <button onClick={() => setI(n)} aria-current={n === i ? "true" : undefined} className={`flex w-full gap-1.5 text-left ${n === i ? "" : "opacity-70 hover:opacity-100"}`}>
                <span className="meta w-3 text-2xs text-faint">{n + 1}</span>
                <span className={`aspect-video flex-1 overflow-hidden rounded-[2px] bg-[#fbfaf7] p-1.5 ${n === i ? "ring-2 ring-accent" : ""}`}>
                  <span className="block truncate text-[0.45rem] font-semibold text-[#1c1c1f]">{sl.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="flex min-w-0 flex-1 flex-col bg-g0" tabIndex={0} aria-roledescription="slide deck" aria-label={`${doc.title}, slide ${i + 1} of ${slides.length}`}>
        <div className="grid min-h-0 flex-1 place-items-center p-6 max-md:p-2">
          {s && (
            <section className="selectable relative aspect-video w-full max-w-4xl overflow-hidden rounded-[2px] bg-[#fbfaf7] p-[6%] text-[#1c1c1f] shadow-[0_2px_16px_rgb(0_0_0/0.5)]" aria-live="polite">
              {doc.sample && <SampleBadge className="absolute top-3 right-3" />}
              <p className="meta text-[0.6rem] text-[#76767c]">{doc.title}</p>
              <h2 className="mt-[4%] text-[clamp(1rem,3.4vw,2.4rem)] leading-tight font-semibold tracking-tight">{s.title}</h2>
              {s.body && <p className="mt-[3%] max-w-[80%] text-[clamp(0.7rem,1.6vw,1.1rem)] leading-relaxed text-[#3a3a40]">{s.body}</p>}
              <span className="meta absolute right-[4%] bottom-[5%] text-[0.6rem] text-[#a1a1a6]">{i + 1} / {slides.length}</span>
            </section>
          )}
        </div>
        <div className="flex h-10 shrink-0 items-center justify-center gap-2 border-t border-line">
          <ToolButton label="Previous slide" onClick={() => go(-1)} disabled={i === 0}><Icon.stepBack /></ToolButton>
          <span className="meta w-14 text-center text-2xs text-muted">{i + 1} / {slides.length}</span>
          <ToolButton label="Next slide" onClick={() => go(1)} disabled={i === slides.length - 1}><Icon.stepFwd /></ToolButton>
        </div>
      </div>
    </div>
  );
}

function FormatIcon({ format }: { format: DocumentRecord["format"] }) {
  const tint = format === "slides" ? "#d08a5a" : format === "pdf" ? "#c06060" : format === "notes" ? "#c9b25a" : "#6f8fc2";
  return (
    <span className="grid h-4 w-3.5 shrink-0 place-items-center rounded-[1px] text-[0.45rem] font-bold text-white" style={{ background: tint }} aria-hidden="true">
      {format === "slides" ? "P" : format === "pdf" ? "A" : format === "notes" ? "N" : "W"}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
