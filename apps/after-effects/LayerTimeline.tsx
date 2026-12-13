"use client";
import { useEffect, useRef, type PointerEvent as RPointerEvent } from "react";
import { timecode } from "@/lib/edit/sequence";
import { Ruler } from "@/ui/editor/Ruler";
import { Icon } from "@/ui/editor/icons";
import type { Transport } from "@/ui/editor/transport";
import { useTimeWriter } from "@/ui/editor/useTransport";
import { useSize } from "@/ui/editor/useSize";
import { aeTime, type Comp } from "./comp";

const ROW = 26;
const LEFT = 300;

/**
 * Composition timeline: layer outline on the left (switches: video, solo, lock), time graph on
 * the right with one bar per layer and the current-time indicator. The graph always fits the
 * comp (After Effects' default "zoom to comp"), so scrubbing maps 1:1 to the visible width.
 */
export function LayerTimeline({
  comp,
  transport,
  duration,
  selected,
  hidden,
  solo,
  onSelect,
  onToggleHidden,
  onToggleSolo,
  compact = false,
}: {
  comp: Comp;
  transport: Transport;
  duration: number;
  selected: number | null;
  hidden: Set<number>;
  solo: number | null;
  onSelect: (i: number) => void;
  onToggleHidden: (i: number) => void;
  onToggleSolo: (i: number) => void;
  compact?: boolean;
}) {
  const graphRef = useRef<HTMLDivElement>(null);
  const ctiRef = useRef<HTMLDivElement>(null);
  const tcRef = useRef<HTMLSpanElement>(null);
  const { w } = useSize(graphRef);
  const pad = 12;
  const pps = Math.max(1, (w - pad * 2) / Math.max(duration, 0.1));
  const ppsRef = useRef(pps);
  useEffect(() => {
    ppsRef.current = pps;
    if (ctiRef.current) ctiRef.current.style.transform = `translateX(${pad + transport.time * pps}px)`;
  }, [pps, transport]);

  useTimeWriter(transport, (t) => {
    if (ctiRef.current) ctiRef.current.style.transform = `translateX(${pad + t * ppsRef.current}px)`;
    if (tcRef.current) tcRef.current.textContent = aeTime(timecode(t));
  });

  const timeAt = (x: number) => {
    const r = graphRef.current!.getBoundingClientRect();
    return (x - r.left - pad) / ppsRef.current;
  };
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const was = transport.playing;
    transport.pause();
    transport.seek(timeAt(e.clientX), { scrub: true });
    const move = (ev: PointerEvent) => transport.seek(timeAt(ev.clientX), { scrub: true });
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      transport.seek(timeAt(ev.clientX));
      if (was) transport.play();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="ae-timeline">
      <div className="flex h-8 shrink-0 items-center gap-3 border-b border-line px-2">
        <span ref={tcRef} className="meta w-24 text-base tracking-normal text-[#6fa8dc]" data-testid="ae-tc">
          {aeTime(timecode(0))}
        </span>
        <span className="meta text-2xs text-faint">{String(Math.round(duration * 25)).padStart(5, "0")} frames · 25.00 fps</span>
      </div>
      <div className="flex min-h-0 flex-1 overflow-y-auto">
        {/* outline */}
        <div className="shrink-0 border-r border-line" style={{ width: compact ? 172 : LEFT }}>
          <div className="grid h-[22px] grid-cols-[3.25rem_1.75rem_1fr] items-center gap-1 border-b border-line px-1.5 text-2xs text-faint">
            <span className="flex gap-1.5"><Icon.eye /><span className="grid w-4 place-items-center">●</span></span>
            <span>#</span>
            <span>Source Name</span>
          </div>
          <ul role="listbox" aria-label="Layers" aria-activedescendant={selected ? `ae-layer-${selected}` : undefined}>
            {comp.layers.map((l) => {
              const isHidden = hidden.has(l.index);
              return (
                <li
                  key={l.index}
                  id={`ae-layer-${l.index}`}
                  role="option"
                  aria-selected={selected === l.index}
                  className={`grid grid-cols-[3.25rem_1.75rem_1fr] items-center gap-1 border-b border-line px-1.5 text-xs ${selected === l.index ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
                  style={{ height: ROW }}
                  onClick={() => onSelect(l.index)}
                  data-layer={l.name}
                >
                  <span className="flex items-center gap-1.5">
                    <button
                      aria-label={`${isHidden ? "Show" : "Hide"} layer ${l.index}`}
                      aria-pressed={!isHidden}
                      className={`grid place-items-center ${isHidden ? "text-g6" : "text-muted hover:text-fg"}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleHidden(l.index);
                      }}
                    >
                      <Icon.eye />
                    </button>
                    <button
                      aria-label={`Solo layer ${l.index}`}
                      aria-pressed={solo === l.index}
                      className={`grid size-4 place-items-center rounded-[2px] text-2xs ${solo === l.index ? "bg-fg text-g1" : "text-faint hover:text-fg"}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSolo(l.index);
                      }}
                    >
                      ●
                    </button>
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="size-2.5 rounded-[1px]" style={{ background: l.label }} />
                    <span className="meta text-2xs">{l.index}</span>
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 text-faint">{l.media.type === "video" ? <Icon.film /> : <Icon.image />}</span>
                    <span className="truncate">{l.name}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        {/* graph */}
        <div ref={graphRef} className="relative min-w-0 flex-1 cursor-default bg-g1" onPointerDown={onPointerDown} data-testid="ae-graph">
          <div style={{ paddingLeft: pad }} className="overflow-hidden">
            <Ruler duration={duration} pps={pps} width={Math.max(0, w - pad)} />
          </div>
          {comp.layers.map((l) => (
            <div key={l.index} className="relative border-b border-line" style={{ height: ROW }}>
              <div
                className={`absolute top-1 bottom-1 rounded-[2px] ${hidden.has(l.index) ? "opacity-35" : ""} ${selected === l.index ? "ring-1 ring-fg/60" : ""}`}
                style={{ left: pad, width: Math.max(2, Math.min(l.duration, duration) * pps), background: `${l.label}aa` }}
                aria-hidden="true"
              >
                {l.duration > duration && <span className="absolute top-0 right-0 bottom-0 w-1 bg-black/30" />}
              </div>
            </div>
          ))}
          <div ref={ctiRef} className="pointer-events-none absolute top-0 bottom-0 left-0 z-10 will-change-transform" data-testid="ae-cti">
            <div className="absolute top-0 -left-[5px] h-3 w-[11px] bg-[#6fa8dc] [clip-path:polygon(0_0,100%_0,100%_55%,50%_100%,0_55%)]" />
            <div className="absolute top-0 bottom-0 left-0 w-px bg-[#6fa8dc]" />
          </div>
        </div>
      </div>
    </div>
  );
}
