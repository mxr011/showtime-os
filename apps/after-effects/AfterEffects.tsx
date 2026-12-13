"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useCatalog, useMediaElement, useWindow, type AppProps } from "@/os/api";
import { findWork, workByCategory } from "@/lib/content/queries";
import type { Work } from "@/lib/content/types";
import { timecode } from "@/lib/edit/sequence";
import { Icon } from "@/ui/editor/icons";
import { useFocusOnMount } from "@/ui/editor/useSize";
import { NotAffiliated, Panel, ToolButton } from "@/ui/editor/Panel";
import { WorkInfo } from "@/ui/editor/WorkInfo";
import { useTimeWriter, useTransport, useTransportState } from "@/ui/editor/useTransport";
import { SampleBadge } from "@/ui/SampleBadge";
import { aeTime, buildComp, layerSequence, topLayer } from "./comp";
import { LayerTimeline } from "./LayerTimeline";

/**
 * After Effects (simulation). Standard workspace: project (compositions by category) on the left,
 * the composition viewer in the middle, Info and Preview on the right, the layer timeline below.
 * Each project is a composition whose layers are its real media; the viewer shows the top visible
 * layer, so the eye and solo switches really change what plays.
 */
export default function AfterEffects({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const groups = useMemo(() => workByCategory(catalog, "after-effects"), [catalog]);
  const first = (groups.flatMap((g) => g.items).find((w) => w.media.some((m) => m.type !== "embed")) ?? groups[0]?.items[0])?.slug;
  const [slug, setSlug] = useState<string | undefined>(docId && findWork(catalog, docId) ? docId : first);
  const work = slug ? findWork(catalog, slug) : undefined;
  const comp = useMemo(() => (work ? buildComp(work) : null), [work]);
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [solo, setSolo] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(1);
  const [grid, setGrid] = useState(false);
  const [safe, setSafe] = useState(false);
  const [loop, setLoop] = useState(true);
  const layer = comp ? topLayer(comp, hidden, solo) : undefined;
  const seq = useMemo(() => (comp ? layerSequence(comp, layer) : layerSequence({ slug: "none", name: "", width: 1920, height: 1080, duration: 0, layers: [] }, undefined)), [comp, layer]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const transport = useTransport(seq, videoRef);
  useMediaElement(videoRef);
  const { playing } = useTransportState(transport);
  const { setTitle } = useWindow(windowId);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);
  const viewerTc = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    transport.setLoop(loop);
  }, [loop, transport]);
  useEffect(() => {
    setTitle(work ? `After Effects · ${work.title}` : "After Effects");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [work?.title]);
  useTimeWriter(transport, (t) => {
    if (viewerTc.current) viewerTc.current.textContent = aeTime(timecode(t));
  });

  const open = (s: string) => {
    setSlug(s);
    setHidden(new Set());
    setSolo(null);
    setSelected(1);
  };
  const toggleHidden = (i: number) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  const toggleSolo = (i: number) => setSolo((s) => (s === i ? null : i));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "SELECT" || e.altKey || e.metaKey || e.ctrlKey) return;
    let handled = true;
    switch (e.key) {
      case " ":
        transport.toggle();
        break;
      case "PageUp":
      case "ArrowLeft":
        transport.step(e.shiftKey ? -10 : -1);
        break;
      case "PageDown":
      case "ArrowRight":
        transport.step(e.shiftKey ? 10 : 1);
        break;
      case "Home":
        transport.seek(0);
        break;
      case "End":
        transport.seek(seq.duration);
        break;
      default:
        handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (!groups.length || !comp || !work) {
    return <div className="grid h-full place-items-center bg-g1 p-6 text-sm text-muted">No projects are placed in After Effects yet.</div>;
  }

  const viewer = (
    <div className="flex h-full min-h-0 flex-col" data-testid="ae-viewer" data-layer={layer?.name ?? ""}>
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
        style={{ background: "#1e1e1e" }}
      >
        <div
          className="relative max-h-full max-w-full"
          style={{
            aspectRatio: `${comp.width} / ${comp.height}`,
            height: "calc(100% - 24px)",
            background: grid ? "repeating-conic-gradient(#5a5a5a 0 25%, #3c3c3c 0 50%) 0 0 / 16px 16px" : "#000",
          }}
        >
          <video
            ref={videoRef}
            className={`absolute inset-0 h-full w-full object-contain ${layer?.media.type === "video" ? "" : "invisible"}`}
            playsInline
            preload="metadata"
            aria-label={layer?.media.alt || "Composition"}
            data-testid="ae-video"
          />
          {layer?.media.type === "image" && (
            // eslint-disable-next-line @next/next/no-img-element -- layer media inside the comp frame
            <img src={layer.media.src} alt={layer.media.alt} className="absolute inset-0 h-full w-full object-contain" />
          )}
          {!layer && <p className="absolute inset-0 grid place-items-center text-xs text-muted">All layers hidden</p>}
          {safe && (
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              <div className="absolute inset-[5%] border border-white/45" />
              <div className="absolute inset-[10%] border border-white/30" />
              <div className="absolute top-1/2 left-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-white/45" />
              <div className="absolute top-1/2 left-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-white/45" />
            </div>
          )}
        </div>
      </div>
      <div className="flex h-7 shrink-0 items-center gap-1.5 border-t border-line px-2 text-2xs text-muted">
        <span className="meta rounded-input bg-g3 px-1.5 py-0.5">Fit</span>
        <span className="meta rounded-input bg-g3 px-1.5 py-0.5">Full</span>
        <ToolButton label="Toggle transparency grid" pressed={grid} onClick={() => setGrid((g) => !g)} className="size-6">
          <span className="block size-3 bg-[repeating-conic-gradient(currentColor_0_25%,transparent_0_50%)] bg-[length:6px_6px]" />
        </ToolButton>
        <ToolButton label="Title/action safe" pressed={safe} onClick={() => setSafe((s) => !s)} className="size-6">
          <Icon.fit />
        </ToolButton>
        <span className="flex-1" />
        <span ref={viewerTc} className="meta text-xs tracking-normal text-[#6fa8dc]">{aeTime(timecode(0))}</span>
        <span className="meta text-faint">
          {comp.width}×{comp.height}
        </span>
      </div>
    </div>
  );

  const preview = (
    <div className="space-y-2 p-2.5" data-testid="ae-preview">
      <div className="flex items-center justify-center gap-1">
        <ToolButton label="First frame (Home)" onClick={() => transport.seek(0)}><Icon.toStart /></ToolButton>
        <ToolButton label="Previous frame (Page Up)" onClick={() => transport.step(-1)}><Icon.stepBack /></ToolButton>
        <ToolButton label={playing ? "Stop (Space)" : "Play (Space)"} onClick={() => transport.toggle()} className="size-8 text-fg">
          {playing ? <Icon.pause /> : <Icon.play />}
        </ToolButton>
        <ToolButton label="Next frame (Page Down)" onClick={() => transport.step(1)}><Icon.stepFwd /></ToolButton>
        <ToolButton label="Last frame (End)" onClick={() => transport.seek(seq.duration)}><Icon.toEnd /></ToolButton>
      </div>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} className="accent-[var(--os-accent)]" />
        Loop
      </label>
      <p className="text-2xs text-faint">Previewing layer {layer?.index ?? "–"} · {layer?.name ?? "none"}</p>
    </div>
  );

  const project = (
    <div className="flex h-full min-h-0 flex-col" data-testid="ae-project">
      <div className="flex shrink-0 gap-2 border-b border-line p-2">
        <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-[2px] bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element -- project thumbnail */}
          <img src={work.thumbnail.src} alt="" className="h-full w-full object-cover" />
        </div>
        <div className="min-w-0 text-2xs leading-relaxed text-muted">
          <p className="truncate text-xs text-fg">{comp.name}</p>
          <p>{comp.width} × {comp.height} (1.00)</p>
          <p>Δ {aeTime(timecode(comp.duration))}, 25.00 fps</p>
          <p>{comp.layers.length} layers</p>
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto py-0.5" role="tree" aria-label="Compositions">
        {groups.map((g) => (
          <li key={g.category} role="treeitem" aria-expanded aria-selected={false}>
            <div className="flex h-6 items-center gap-1.5 px-2 text-xs text-muted">
              <span className="text-[#c9a35a]"><Icon.folder /></span>
              <span className="truncate">{g.category}</span>
            </div>
            <ul role="group">
              {g.items.map((w: Work) => (
                <li key={w.slug} role="treeitem" aria-selected={w.slug === slug}>
                  <button
                    className={`flex h-6 w-full items-center gap-1.5 pr-2 pl-6 text-left text-xs ${w.slug === slug ? "bg-select text-fg" : "text-fg/90 hover:bg-g3"}`}
                    onClick={() => open(w.slug)}
                    data-testid={`ae-comp-${w.slug}`}
                  >
                    <span className="shrink-0 text-[#8fb0d8]"><Icon.comp /></span>
                    <span className="truncate">{w.title}</span>
                    {w.sample && <SampleBadge />}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );

  const timeline = (
    <LayerTimeline
      comp={comp}
      transport={transport}
      duration={seq.duration}
      selected={selected}
      hidden={hidden}
      solo={solo}
      onSelect={setSelected}
      onToggleHidden={toggleHidden}
      onToggleSolo={toggleSolo}
    />
  );

  if (layout === "compact") {
    return (
      <div className="flex h-full flex-col gap-1 overflow-y-auto bg-g0 p-1" ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown} data-testid="after-effects" data-layout="compact">
        <Panel tabs={[`Composition: ${comp.name}`]} className="h-[40svh] shrink-0">{viewer}</Panel>
        <Panel tabs={["Preview"]} className="shrink-0">{preview}</Panel>
        <Panel tabs={[comp.name]} className="h-56 shrink-0">
          <LayerTimeline
            comp={comp}
            transport={transport}
            duration={seq.duration}
            selected={selected}
            hidden={hidden}
            solo={solo}
            onSelect={setSelected}
            onToggleHidden={toggleHidden}
            onToggleSolo={toggleSolo}
            compact
          />
        </Panel>
        <Panel tabs={["Project"]} className="h-72 shrink-0">{project}</Panel>
        <Panel tabs={["Info"]} className="h-80 shrink-0"><WorkInfo work={work} /></Panel>
        <div className="px-2 py-1"><NotAffiliated product="Adobe After Effects" /></div>
      </div>
    );
  }

  return (
    <div
      className="grid h-full min-h-0 grid-cols-[minmax(200px,0.7fr)_minmax(0,2fr)_minmax(220px,0.8fr)] grid-rows-[minmax(0,1.35fr)_minmax(0,1fr)_auto] gap-1 bg-g0 p-1 outline-none"
      onKeyDown={onKeyDown}
      ref={rootRef}
      tabIndex={-1}
      data-testid="after-effects"
      data-layout="desktop"
      data-comp={comp.slug}
    >
      <Panel tabs={["Project", "Effect Controls"]} label="Project">{project}</Panel>
      <Panel tabs={[`Composition: ${comp.name}`, "Layer", "Footage"]} label="Composition viewer" actions={work.sample ? <SampleBadge /> : undefined}>
        {viewer}
      </Panel>
      <div className="flex min-h-0 flex-col gap-1">
        <Panel tabs={["Preview"]} className="shrink-0">{preview}</Panel>
        <Panel tabs={["Info", "Effects & Presets"]} className="flex-1" label="Info"><WorkInfo work={work} /></Panel>
      </div>
      <Panel tabs={[comp.name, "Render Queue"]} className="col-span-3" label="Timeline">{timeline}</Panel>
      <div className="col-span-3 flex h-5 items-center justify-between px-1.5">
        <NotAffiliated product="Adobe After Effects" />
        <span className="meta hidden text-2xs text-faint lg:inline">Space preview · PgUp PgDn frame · Home End</span>
      </div>
    </div>
  );
}
