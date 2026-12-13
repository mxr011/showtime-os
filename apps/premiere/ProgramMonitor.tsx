"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { EmbedMedia } from "@/lib/content/types";
import { timecode, type Sequence } from "@/lib/edit/sequence";
import { Icon } from "@/ui/editor/icons";
import { ToolButton } from "@/ui/editor/Panel";
import { loadPeaks, levelAt, type Peaks } from "@/ui/editor/peaks";
import type { Transport } from "@/ui/editor/transport";
import { useTimeWriter, useTransportState } from "@/ui/editor/useTransport";

/**
 * Program monitor: the sequence output. One <video> (owned by the Transport) for video clips,
 * an <img> for stills, or a host player when a linked film is open.
 */
export function ProgramMonitor({
  seq,
  transport,
  videoRef,
  linked,
  onCloseLinked,
  compact,
}: {
  seq: Sequence;
  transport: Transport;
  videoRef: RefObject<HTMLVideoElement | null>;
  linked: EmbedMedia | null;
  onCloseLinked: () => void;
  compact?: boolean;
}) {
  const { playing, clipId } = useTransportState(transport);
  const clip = seq.clips.find((c) => c.id === clipId);
  const tcRef = useRef<HTMLSpanElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const [peaks, setPeaks] = useState<Peaks | null>(null);
  const peaksSrc = clip?.media.type === "video" ? clip.media.peaks : undefined;

  useEffect(() => {
    let live = true;
    if (peaksSrc) loadPeaks(peaksSrc).then((p) => live && setPeaks(p));
    return () => {
      live = false;
      setPeaks(null);
    };
  }, [peaksSrc]);

  useTimeWriter(transport, (t) => {
    if (tcRef.current) tcRef.current.textContent = timecode(t);
    const m = meterRef.current;
    if (m) {
      const c = transport.current;
      const lvl = transport.playing && c ? levelAt(peaks, t - c.start) : 0;
      m.style.setProperty("--lvl", String(Math.min(1, Math.sqrt(lvl))));
    }
  });

  const showStill = clip?.kind === "image";
  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="pr-monitor">
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black">
        <video
          ref={videoRef}
          className={`max-h-full max-w-full ${showStill || linked ? "invisible absolute" : ""}`}
          style={{ aspectRatio: clip ? `${clip.media.width} / ${clip.media.height}` : `${seq.width} / ${seq.height}` }}
          playsInline
          preload="metadata"
          aria-label={clip?.media.alt || "Program monitor"}
          data-testid="pr-video"
        />
        {showStill && clip && (
          // eslint-disable-next-line @next/next/no-img-element -- content media at its own size inside a letterboxed monitor
          <img src={clip.media.src} alt={clip.media.alt} className="max-h-full max-w-full object-contain" />
        )}
        {linked && (
          <div className="absolute inset-0 flex flex-col bg-black">
            <iframe
              src={linked.url}
              title={linked.title}
              className="min-h-0 w-full flex-1"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
            <div className="flex h-7 items-center justify-between bg-g2 px-2 text-xs text-muted">
              <span className="truncate">Linked media · plays from {linked.provider === "vimeo" ? "Vimeo" : linked.provider}</span>
              <button className="rounded-control px-2 py-0.5 hover:bg-g4 hover:text-fg" onClick={onCloseLinked}>
                Back to sequence
              </button>
            </div>
          </div>
        )}
        {!seq.clips.length && !linked && <p className="absolute text-xs text-muted">No local media in this sequence</p>}
        {/* audio meters (from the clip's real waveform) */}
        {!compact && (
          <div ref={meterRef} className="absolute top-2 right-2 bottom-2 flex w-2.5 gap-px" aria-hidden="true" style={{ ["--lvl" as string]: 0 }}>
            {[0, 1].map((i) => (
              <div key={i} className="relative flex-1 overflow-hidden bg-white/5">
                <div
                  className="absolute inset-x-0 bottom-0 origin-bottom bg-gradient-to-t from-[#4fae6e] via-[#c9c24a] to-[#d0553f] transition-transform duration-75"
                  style={{ height: "100%", transform: "scaleY(var(--lvl))" }}
                />
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex h-7 shrink-0 items-center gap-2 px-2">
        <span ref={tcRef} className="meta text-sm tracking-normal text-accent" data-testid="pr-monitor-tc">
          {timecode(0)}
        </span>
        <span className="flex-1" />
        <span className="meta text-2xs text-faint">{seq.width}×{seq.height} · 25 fps</span>
        <span className="meta text-sm tracking-normal text-muted">{timecode(seq.duration)}</span>
      </div>
      <div className="flex h-9 shrink-0 items-center justify-center gap-1 border-t border-line">
        <ToolButton label="Go to in point (Home)" onClick={() => transport.seek(0)} disabled={!seq.clips.length}><Icon.toStart /></ToolButton>
        <ToolButton label="Step back one frame (Left)" onClick={() => transport.step(-1)} disabled={!seq.clips.length}><Icon.stepBack /></ToolButton>
        <ToolButton
          label={playing ? "Pause (Space)" : "Play (Space)"}
          onClick={() => transport.toggle()}
          disabled={!seq.clips.length}
          className="size-8 text-fg"
        >
          {playing ? <Icon.pause /> : <Icon.play />}
        </ToolButton>
        <ToolButton label="Step forward one frame (Right)" onClick={() => transport.step(1)} disabled={!seq.clips.length}><Icon.stepFwd /></ToolButton>
        <ToolButton label="Go to out point (End)" onClick={() => transport.seek(seq.duration)} disabled={!seq.clips.length}><Icon.toEnd /></ToolButton>
      </div>
    </div>
  );
}
