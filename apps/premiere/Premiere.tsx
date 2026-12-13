"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useCatalog, useMediaElement, useWindow, type AppProps } from "@/os/api";
import { findWork, workByCategory } from "@/lib/content/queries";
import type { EmbedMedia, Work } from "@/lib/content/types";
import { buildSequence, nextEdit, prevEdit } from "@/lib/edit/sequence";
import { Icon } from "@/ui/editor/icons";
import { useFocusOnMount } from "@/ui/editor/useSize";
import { NotAffiliated, Panel, ToolButton } from "@/ui/editor/Panel";
import { WorkInfo } from "@/ui/editor/WorkInfo";
import { useTransport } from "@/ui/editor/useTransport";
import { SampleBadge } from "@/ui/SampleBadge";
import { ProgramMonitor } from "./ProgramMonitor";
import { ProjectPanel } from "./ProjectPanel";
import { Timeline, type Tool } from "./Timeline";

/**
 * Premiere Pro (simulation). Editing workspace: info (source area) and program monitor on top,
 * project bins, tools and the sequence timeline below. Each portfolio project is a sequence
 * built from its real media; the timeline drives real playback.
 */
export default function Premiere({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const groups = useMemo(() => workByCategory(catalog, "premiere"), [catalog]);
  // open on the first sequence with local media (linked-only projects need the network)
  const first = (groups.flatMap((g) => g.items).find((w) => w.media.some((m) => m.type !== "embed")) ?? groups[0]?.items[0])?.slug;
  const [slug, setSlug] = useState<string | undefined>(docId && findWork(catalog, docId) ? docId : first);
  const work = slug ? findWork(catalog, slug) : undefined;
  const seq = useMemo(() => buildSequence(work ?? { slug: "empty", media: [] }), [work]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const transport = useTransport(seq, videoRef);
  useMediaElement(videoRef);
  const [linked, setLinked] = useState<EmbedMedia | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [zoomCmd, setZoomCmd] = useState<{ n: number; kind: "in" | "out" | "fit" }>({ n: 0, kind: "fit" });
  const { setTitle } = useWindow(windowId);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);

  useEffect(() => {
    setTitle(work ? `Premiere Pro · ${work.title}` : "Premiere Pro");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [work?.title]);

  const open = (s: string) => {
    setLinked(null);
    setSlug(s);
  };
  const openLinked = (m: EmbedMedia) => {
    transport.pause();
    setLinked(m);
  };

  // all-embed projects open straight into their first film
  const [autoLinked, setAutoLinked] = useState<string | undefined>(undefined);
  if (work && !seq.clips.length && seq.linked.length && autoLinked !== work.slug) {
    setAutoLinked(work.slug);
    setLinked(seq.linked[0].media);
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.altKey || e.metaKey || e.ctrlKey) return;
    const handled = (() => {
      switch (e.key) {
        case " ":
          transport.toggle();
          return true;
        case "k":
        case "K":
          transport.pause();
          return true;
        case "l":
        case "L":
          transport.play();
          return true;
        case "j":
        case "J":
          transport.pause();
          transport.seek(transport.time - 1);
          return true;
        case "ArrowLeft":
          transport.step(e.shiftKey ? -5 : -1);
          return true;
        case "ArrowRight":
          transport.step(e.shiftKey ? 5 : 1);
          return true;
        case "ArrowUp":
          if ((e.target as HTMLElement).closest("[role=tree]")) return false;
          transport.seek(prevEdit(seq, transport.time));
          return true;
        case "ArrowDown":
          if ((e.target as HTMLElement).closest("[role=tree]")) return false;
          transport.seek(nextEdit(seq, transport.time));
          return true;
        case "Home":
          transport.seek(0);
          return true;
        case "End":
          transport.seek(seq.duration);
          return true;
        case "=":
        case "+":
          setZoomCmd((z) => ({ n: z.n + 1, kind: "in" }));
          return true;
        case "-":
          setZoomCmd((z) => ({ n: z.n + 1, kind: "out" }));
          return true;
        case "\\":
          setZoomCmd((z) => ({ n: z.n + 1, kind: "fit" }));
          return true;
        case "v":
        case "V":
          setTool("select");
          return true;
        case "h":
        case "H":
          setTool("hand");
          return true;
        case "z":
        case "Z":
          setTool("zoom");
          return true;
      }
      return false;
    })();
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (!groups.length) {
    return (
      <div className="grid h-full place-items-center bg-g1 p-6 text-center text-sm text-muted">
        No projects are placed in Premiere Pro yet.
      </div>
    );
  }

  const header = work && (
    <div className="flex items-center gap-2">
      {work.sample && <SampleBadge />}
    </div>
  );

  if (layout === "compact") {
    return (
      <div className="flex h-full flex-col gap-1 overflow-y-auto bg-g0 p-1" ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown} data-testid="premiere" data-layout="compact">
        <Panel tabs={["Program"]} className="h-[42svh] shrink-0" actions={header}>
          <ProgramMonitor seq={seq} transport={transport} videoRef={videoRef} linked={linked} onCloseLinked={() => setLinked(null)} compact />
        </Panel>
        <Panel tabs={[work?.title ?? "Sequence"]} className="h-64 shrink-0">
          <Timeline seq={seq} transport={transport} tool="select" title="" zoomCmd={zoomCmd} compact />
        </Panel>
        <Panel tabs={["Project"]} className="h-72 shrink-0">
          <ProjectPanel groups={groups} openSlug={slug} onOpen={open} onLinked={openLinked} />
        </Panel>
        {work && (
          <Panel tabs={["Info"]} className="h-80 shrink-0">
            <WorkInfo work={work} />
          </Panel>
        )}
        <div className="px-2 py-1"><NotAffiliated product="Adobe Premiere Pro" /></div>
      </div>
    );
  }

  return (
    <div
      className="grid h-full min-h-0 grid-cols-[minmax(220px,0.85fr)_minmax(0,1.6fr)] grid-rows-[minmax(0,1.15fr)_minmax(0,1fr)_auto] gap-1 bg-g0 p-1 outline-none"
      onKeyDown={onKeyDown}
      ref={rootRef}
      tabIndex={-1}
      data-testid="premiere"
      data-layout="desktop"
      data-sequence={seq.slug}
    >
      <Panel tabs={["Info", "Effect Controls", "Audio Clip Mixer"]} label="Info">
        {work ? <WorkInfo work={work} /> : null}
      </Panel>
      <Panel tabs={[`Program: ${work?.title ?? "None"}`]} actions={header} label="Program monitor">
        <ProgramMonitor seq={seq} transport={transport} videoRef={videoRef} linked={linked} onCloseLinked={() => setLinked(null)} />
      </Panel>
      <Panel tabs={["Project: Portfolio", "Media Browser"]} label="Project">
        <ProjectPanel groups={groups} openSlug={slug} onOpen={open} onLinked={openLinked} />
      </Panel>
      <div className="flex min-h-0 gap-1">
        <div className="flex w-9 shrink-0 flex-col items-center gap-0.5 rounded-[3px] bg-g2 py-1" role="toolbar" aria-label="Tools" aria-orientation="vertical">
          <ToolButton label="Selection tool (V)" pressed={tool === "select"} onClick={() => setTool("select")}><Icon.select /></ToolButton>
          <ToolButton label="Hand tool (H)" pressed={tool === "hand"} onClick={() => setTool("hand")}><Icon.hand /></ToolButton>
          <ToolButton label="Zoom tool (Z, Alt-click to zoom out)" pressed={tool === "zoom"} onClick={() => setTool("zoom")}><Icon.zoom /></ToolButton>
          <ToolButton label="Razor tool (not available in this simulation)" disabled><Icon.razor /></ToolButton>
          <ToolButton label="Type tool (not available in this simulation)" disabled><Icon.type /></ToolButton>
        </div>
        <Panel tabs={[work?.title ?? "Sequence"]} className="flex-1" label="Timeline">
          <Timeline seq={seq} transport={transport} tool={tool} title={timelineTitle(work)} zoomCmd={zoomCmd} />
        </Panel>
      </div>
      <div className="col-span-2 flex h-5 items-center justify-between px-1.5">
        <NotAffiliated product="Adobe Premiere Pro" />
        <span className="meta hidden text-2xs text-faint lg:inline">Space play · ← → frame · ↑ ↓ edit · J K L · \ fit</span>
      </div>
    </div>
  );
}

function timelineTitle(work: Work | undefined) {
  if (!work) return "";
  return [work.client, work.year].filter(Boolean).join(" · ");
}
