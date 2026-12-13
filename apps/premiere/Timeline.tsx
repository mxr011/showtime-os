"use client";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { fitZoom, timecode, type Clip, type Sequence } from "@/lib/edit/sequence";
import { Ruler } from "@/ui/editor/Ruler";
import { Icon } from "@/ui/editor/icons";
import { ToolButton } from "@/ui/editor/Panel";
import type { Transport } from "@/ui/editor/transport";
import { useTimeWriter, useTransportState } from "@/ui/editor/useTransport";
import { useSize } from "@/ui/editor/useSize";
import { Waveform } from "@/ui/editor/Waveform";

export type Tool = "select" | "hand" | "zoom";

const HEADER_W = 108;
const RULER_H = 22;
const TRACKS: { id: string; kind: "video" | "audio"; h: number; main?: boolean }[] = [
  { id: "V3", kind: "video", h: 24 },
  { id: "V2", kind: "video", h: 24 },
  { id: "V1", kind: "video", h: 58, main: true },
  { id: "A1", kind: "audio", h: 50, main: true },
  { id: "A2", kind: "audio", h: 24 },
  { id: "A3", kind: "audio", h: 24 },
];
const MIN_PPS = 1.5;
const MAX_PPS = 240;

/**
 * Sequence timeline bound to the Transport. Zoom lives in React state (changes rarely);
 * the playhead and timecode are written straight to the DOM on every clock tick.
 */
export function Timeline({
  seq,
  transport,
  tool,
  title,
  zoomCmd,
  compact = false,
}: {
  seq: Sequence;
  transport: Transport;
  tool: Tool;
  title: string;
  /** zoom requests from the app's keyboard handler: a counter bump per request */
  zoomCmd: { n: number; kind: "in" | "out" | "fit" };
  /** phones: main tracks only, narrow headers */
  compact?: boolean;
}) {
  const tracks = compact ? TRACKS.filter((t) => t.main) : TRACKS;
  const headerW = compact ? 64 : HEADER_W;
  const split = tracks.findIndex((t) => t.kind === "audio");
  const scrollRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const tcRef = useRef<HTMLSpanElement>(null);
  const { w } = useSize(scrollRef);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit
  const pps = zoom ?? fitZoom(seq.duration, w || 600);
  const ppsRef = useRef(pps);
  const { clipId, playing } = useTransportState(transport);
  const contentW = Math.max(w, seq.duration * pps + 160);

  useEffect(() => {
    ppsRef.current = pps;
    // keep the playhead where it was after a zoom
    const s = scrollRef.current;
    if (s && zoom !== null) {
      const x = transport.time * pps;
      if (x < s.scrollLeft || x > s.scrollLeft + s.clientWidth) s.scrollLeft = x - s.clientWidth / 2;
    }
    if (headRef.current) headRef.current.style.transform = `translateX(${transport.time * pps}px)`;
  }, [pps, zoom, transport]);

  // new sequence: back to fit
  const [seqSlug, setSeqSlug] = useState(seq.slug);
  if (seqSlug !== seq.slug) {
    setSeqSlug(seq.slug);
    setZoom(null);
  }

  useTimeWriter(transport, (t) => {
    const x = t * ppsRef.current;
    if (headRef.current) headRef.current.style.transform = `translateX(${x}px)`;
    if (tcRef.current) tcRef.current.textContent = timecode(t);
    const s = scrollRef.current;
    if (s && transport.playing && (x > s.scrollLeft + s.clientWidth - 24 || x < s.scrollLeft)) s.scrollLeft = x - 24;
  });

  // keyboard zoom from the app (adjusted during render, no effect round-trip)
  const [cmdN, setCmdN] = useState(zoomCmd.n);
  if (cmdN !== zoomCmd.n) {
    setCmdN(zoomCmd.n);
    setZoom(zoomCmd.kind === "fit" ? null : Math.min(MAX_PPS, Math.max(MIN_PPS, pps * (zoomCmd.kind === "in" ? 1.5 : 1 / 1.5))));
  }

  /* ------------------------------------------------------ pointer: scrub / pan / zoom */

  const timeAt = (clientX: number) => {
    const s = scrollRef.current!;
    const r = s.getBoundingClientRect();
    return (clientX - r.left + s.scrollLeft) / ppsRef.current;
  };

  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const s = scrollRef.current!;
    if (tool === "zoom") {
      const t = timeAt(e.clientX);
      const next = Math.min(MAX_PPS, Math.max(MIN_PPS, ppsRef.current * (e.altKey ? 1 / 1.6 : 1.6)));
      setZoom(next);
      requestAnimationFrame(() => {
        const r = s.getBoundingClientRect();
        s.scrollLeft = t * next - (e.clientX - r.left);
      });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "hand") {
      const x0 = e.clientX;
      const left0 = s.scrollLeft;
      const move = (ev: PointerEvent) => (s.scrollLeft = left0 - (ev.clientX - x0));
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      return;
    }
    const wasPlaying = transport.playing;
    transport.pause();
    transport.seek(timeAt(e.clientX), { scrub: true });
    const move = (ev: PointerEvent) => transport.seek(timeAt(ev.clientX), { scrub: true });
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      transport.seek(timeAt(ev.clientX));
      if (wasPlaying) transport.play();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.altKey && !e.ctrlKey) return;
    e.preventDefault();
    setZoom(Math.min(MAX_PPS, Math.max(MIN_PPS, ppsRef.current * (e.deltaY < 0 ? 1.15 : 1 / 1.15))));
  };

  const cursor = tool === "hand" ? "cursor-grab" : tool === "zoom" ? "cursor-zoom-in" : "cursor-default";
  const slider = Math.log(pps / MIN_PPS) / Math.log(MAX_PPS / MIN_PPS);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="pr-timeline">
      <div className="flex h-8 shrink-0 items-center gap-3 border-b border-line px-2">
        <span ref={tcRef} className="meta w-[7.5rem] text-base tracking-normal text-accent" data-testid="pr-timeline-tc">
          {timecode(0)}
        </span>
        <span className="truncate text-xs text-muted">{title}</span>
        <span className="flex-1" />
        <span className="meta text-2xs text-faint">{playing ? "PLAYING" : ""}</span>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* track headers */}
        <div className="shrink-0 border-r border-line bg-g2" style={{ width: headerW }}>
          <div style={{ height: RULER_H }} className="border-b border-line" />
          {tracks.map((tr, i) => (
            <div
              key={tr.id}
              className={`flex items-center gap-1 border-b border-line px-1.5 ${i === split ? "border-t border-t-line-strong" : ""}`}
              style={{ height: tr.h }}
            >
              <span className={`meta grid h-4 w-6 place-items-center rounded-[2px] text-2xs ${tr.main ? "bg-g5 text-fg" : "text-faint"}`}>{tr.id}</span>
              {tr.kind === "video" ? (
                <span className={tr.main ? "text-muted" : "text-faint"}><Icon.eye /></span>
              ) : (
                <span className={tr.main ? "text-muted" : "text-faint"}><Icon.speaker /></span>
              )}
              <span className="text-faint"><Icon.lock /></span>
            </div>
          ))}
        </div>
        {/* scrollable timeline */}
        <div
          ref={scrollRef}
          className={`relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden bg-g1 ${cursor}`}
          onPointerDown={onPointerDown}
          onWheel={onWheel}
          data-testid="pr-timeline-scroll"
          data-pps={pps.toFixed(3)}
        >
          <div className="relative" style={{ width: contentW }}>
            <Ruler duration={seq.duration} pps={pps} width={contentW} height={RULER_H} />
            {tracks.map((tr, i) => (
              <div key={tr.id} className={`relative border-b border-line ${i === split ? "border-t border-t-line-strong" : ""}`} style={{ height: tr.h }}>
                {tr.main &&
                  seq.clips.map((c) =>
                    tr.kind === "video" ? (
                      <VideoClip key={c.id} clip={c} pps={pps} active={c.id === clipId} />
                    ) : c.hasAudio ? (
                      <AudioClip key={c.id} clip={c} pps={pps} active={c.id === clipId} height={tr.h} />
                    ) : null,
                  )}
              </div>
            ))}
            {/* playhead */}
            <div ref={headRef} className="pointer-events-none absolute top-0 bottom-0 left-0 z-10 will-change-transform" data-testid="pr-playhead">
              <div className="absolute top-0 -left-[5px] h-3 w-[11px] bg-accent [clip-path:polygon(0_0,100%_0,100%_55%,50%_100%,0_55%)]" />
              <div className="absolute top-0 bottom-0 left-0 w-px bg-accent" />
            </div>
          </div>
          {!seq.clips.length && (
            <p className="absolute inset-x-0 top-1/2 text-center text-xs text-muted">
              This project&apos;s films play from their host. Open them from the Project panel.
            </p>
          )}
        </div>
      </div>
      <div className="flex h-7 shrink-0 items-center gap-2 border-t border-line px-2">
        <ToolButton label="Zoom out" onClick={() => setZoom(Math.max(MIN_PPS, pps / 1.5))}>
          <span className="text-sm leading-none">−</span>
        </ToolButton>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(slider * 1000)}
          onChange={(e) => setZoom(MIN_PPS * Math.pow(MAX_PPS / MIN_PPS, Number(e.target.value) / 1000))}
          aria-label="Timeline zoom"
          className="h-1 w-40 accent-[var(--os-accent)]"
        />
        <ToolButton label="Zoom in" onClick={() => setZoom(Math.min(MAX_PPS, pps * 1.5))}>
          <span className="text-sm leading-none">+</span>
        </ToolButton>
        <ToolButton label="Zoom to sequence (\\)" onClick={() => setZoom(null)} pressed={zoom === null}>
          <Icon.fit />
        </ToolButton>
      </div>
    </div>
  );
}

function VideoClip({ clip, pps, active }: { clip: Clip; pps: number; active: boolean }) {
  const thumb = clip.media.type === "video" ? clip.media.poster : clip.media.src;
  const w = clip.duration * pps;
  return (
    <div
      className={`absolute top-0.5 bottom-0.5 overflow-hidden rounded-[2px] border ${active ? "border-fg/70" : "border-black/40"}`}
      style={{ left: clip.start * pps, width: Math.max(2, w - 1), background: clip.kind === "image" ? "#6f7fa8" : "#8a76b8" }}
      data-clip={clip.label}
      title={clip.label}
    >
      <div
        className="absolute inset-x-0 top-3.5 bottom-0 opacity-90"
        style={{ backgroundImage: `url(${thumb})`, backgroundSize: "auto 100%", backgroundRepeat: w > 120 ? "repeat-x" : "no-repeat" }}
      />
      <span className="absolute top-0 left-1 truncate text-2xs leading-[14px] text-black/85" style={{ maxWidth: w - 8 }}>
        {clip.label}
      </span>
    </div>
  );
}

function AudioClip({ clip, pps, active, height }: { clip: Clip; pps: number; active: boolean; height: number }) {
  const w = clip.duration * pps;
  const peaks = clip.media.type === "video" ? clip.media.peaks : undefined;
  return (
    <div
      className={`absolute top-0.5 bottom-0.5 overflow-hidden rounded-[2px] border ${active ? "border-fg/70" : "border-black/40"}`}
      style={{ left: clip.start * pps, width: Math.max(2, w - 1), background: "#4f8f6c" }}
      title={`${clip.label} (audio)`}
    >
      {peaks && <Waveform src={peaks} width={Math.max(2, w - 1)} height={height - 6} />}
    </div>
  );
}
