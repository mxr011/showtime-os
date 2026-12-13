"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useCatalog, useMediaElement, useWindow, type AppProps } from "@/os/api";
import { tracksIn } from "@/lib/content/queries";
import { isSelfHosted, MUSIC_FOLDERS, type MusicFolder, type Track } from "@/lib/content/types";
import { shortDuration } from "@/lib/edit/sequence";
import { Icon } from "@/ui/editor/icons";
import { ToolButton } from "@/ui/editor/Panel";
import { Waveform } from "@/ui/editor/Waveform";
import { useFocusOnMount, useSize } from "@/ui/editor/useSize";
import { SampleBadge } from "@/ui/SampleBadge";

type Repeat = "off" | "all" | "one";

/**
 * Music player. Owned tracks play from a self-hosted <audio> registered as background media,
 * so they keep playing while the window is minimised. Third-party material only ever plays
 * through its authorised embed. The waveform is the scrubber.
 */
export default function Music({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const folders = useMemo(() => MUSIC_FOLDERS.map((f) => ({ ...f, tracks: tracksIn(catalog, f.slug) })), [catalog]);
  // opened on a track (Files, Search, Terminal): start in its folder with it cued
  const cued = docId ? folders.flatMap((f) => f.tracks).find((t) => t.slug === docId) : undefined;
  const firstFolder = cued?.folder ?? (folders.find((f) => f.tracks.length) ?? folders[0]).slug;
  const [folder, setFolder] = useState<MusicFolder>(firstFolder);
  const list = folders.find((f) => f.slug === folder)?.tracks ?? [];
  const [queue, setQueue] = useState<Track[]>(list);
  const [current, setCurrent] = useState<Track | null>(cued ?? null);
  const [playing, setPlaying] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>("off");
  const [volume, setVolume] = useState(0.8);
  const audioRef = useRef<HTMLAudioElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useMediaElement(audioRef, { background: true });
  useFocusOnMount(rootRef);
  const { setTitle } = useWindow(windowId);

  useEffect(() => {
    setTitle(current ? `Music · ${current.title}` : "Music");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [current?.title]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const play = useCallback((t: Track, q: Track[]) => {
    setQueue(q);
    setCurrent(t);
    setPlaying(isSelfHosted(t));
  }, []);

  // load + play when the track changes
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!current || !isSelfHosted(current) || !current.audio) {
      a.pause();
      a.removeAttribute("src");
      a.load();
      return;
    }
    a.src = current.audio.src;
    a.load();
    a.play().catch(() => setPlaying(false));
  }, [current]);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!current) return;
      const i = queue.findIndex((t) => t.slug === current.slug);
      const next = queue[(i + dir + queue.length) % queue.length];
      if (next) play(next, queue);
    },
    [current, queue, play],
  );

  const toggle = () => {
    const a = audioRef.current;
    if (!a || !current || !isSelfHosted(current)) {
      if (!current) {
        const first = list.find((t) => isSelfHosted(t)) ?? list[0];
        if (first) play(first, list);
      }
      return;
    }
    if (a.paused) a.play().catch(() => setPlaying(false));
    else a.pause();
  };

  // OS media keys / lock screen
  useEffect(() => {
    const ms = typeof navigator !== "undefined" ? navigator.mediaSession : undefined;
    if (!ms || !current) return;
    ms.metadata = new MediaMetadata({ title: current.title, artist: current.artist, artwork: [{ src: current.artwork.src }] });
    ms.setActionHandler("play", () => audioRef.current?.play());
    ms.setActionHandler("pause", () => audioRef.current?.pause());
    ms.setActionHandler("nexttrack", () => step(1));
    ms.setActionHandler("previoustrack", () => step(-1));
    return () => {
      for (const a of ["play", "pause", "nexttrack", "previoustrack"] as const) ms.setActionHandler(a, null);
    };
  }, [current, step]);

  const onEnded = () => {
    if (repeat === "one") {
      const a = audioRef.current!;
      a.currentTime = 0;
      void a.play();
      return;
    }
    const i = queue.findIndex((t) => t.slug === current?.slug);
    if (i < queue.length - 1) play(queue[i + 1], queue);
    else if (repeat === "all" && queue.length) play(queue[0], queue);
    else setPlaying(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === " " && tag !== "BUTTON") {
      e.preventDefault();
      toggle();
    }
  };

  const compact = layout === "compact";
  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={`flex h-full min-h-0 flex-col bg-g1 outline-none`}
      data-testid="music"
      data-layout={layout}
      data-playing={playing ? "true" : "false"}
      data-track={current?.slug ?? ""}
    >
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={onEnded}
        data-testid="music-audio"
      />
      <div className={`flex min-h-0 flex-1 ${compact ? "flex-col" : ""}`}>
        <nav
          className={compact ? "flex shrink-0 gap-1 overflow-x-auto border-b border-line p-2" : "w-48 shrink-0 border-r border-line bg-g2 p-2"}
          aria-label="Library"
        >
          {!compact && <p className="meta px-2 pt-1 pb-2 text-2xs text-faint">Library</p>}
          {folders.map((f) => (
            <button
              key={f.slug}
              onClick={() => setFolder(f.slug)}
              aria-current={f.slug === folder ? "page" : undefined}
              className={`flex h-7 shrink-0 items-center gap-2 rounded-control px-2 text-left text-xs ${compact ? "" : "w-full"} ${f.slug === folder ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
            >
              <span className="truncate">{f.label}</span>
              <span className="ml-auto text-2xs text-faint">{f.tracks.length}</span>
            </button>
          ))}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex shrink-0 items-end gap-4 border-b border-line p-4">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-[3px] bg-g3">
              {list[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- artwork
                <img src={list[0].artwork.src} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-faint"><Icon.speaker /></span>
              )}
            </div>
            <div className="min-w-0">
              <p className="meta text-2xs text-faint">Folder</p>
              <h2 className="text-xl text-fg">{MUSIC_FOLDERS.find((f) => f.slug === folder)?.label}</h2>
              <p className="text-xs text-muted">{list.length} {list.length === 1 ? "track" : "tracks"}</p>
            </div>
          </header>
          {list.length ? (
            <div className="min-h-0 flex-1 overflow-y-auto" role="grid" aria-label="Tracks">
              <div className="sticky top-0 grid grid-cols-[2rem_1fr_8rem_3.5rem] gap-3 border-b border-line bg-g1 px-4 py-1.5 text-2xs text-faint max-md:grid-cols-[2rem_1fr_3.5rem]" role="row">
                <span>#</span>
                <span>Title</span>
                <span className="max-md:hidden">Category</span>
                <span className="text-right">Time</span>
              </div>
              {list.map((t, i) => {
                const active = current?.slug === t.slug;
                return (
                  <button
                    key={t.slug}
                    role="row"
                    onClick={() => play(t, list)}
                    aria-current={active ? "true" : undefined}
                    className={`grid w-full grid-cols-[2rem_1fr_8rem_3.5rem] items-center gap-3 px-4 py-2 text-left text-xs max-md:grid-cols-[2rem_1fr_3.5rem] ${active ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
                    data-testid={`track-${t.slug}`}
                  >
                    <span className={`meta text-2xs ${active ? "text-accent" : "text-faint"}`}>{active && playing ? "▶" : i + 1}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-fg">{t.title}</span>
                      <span className="truncate text-faint">{t.artist}</span>
                      {t.original && <span className="truncate text-faint max-md:hidden">· original by {t.original.artist}</span>}
                      {t.sample && <SampleBadge />}
                      {t.rights === "embed" && <span className="meta text-2xs text-faint">Embed</span>}
                    </span>
                    <span className="truncate max-md:hidden">{t.category}</span>
                    <span className="meta text-right text-2xs">{t.audio ? shortDuration(t.audio.duration) : "–"}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="p-6 text-xs text-muted">Nothing in this folder yet.</p>
          )}
        </div>
      </div>
      <NowPlaying
        track={current}
        playing={playing}
        audioRef={audioRef}
        onToggle={toggle}
        onPrev={() => step(-1)}
        onNext={() => step(1)}
        repeat={repeat}
        onRepeat={() => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"))}
        volume={volume}
        onVolume={setVolume}
        compact={compact}
      />
    </div>
  );
}

function NowPlaying({
  track,
  playing,
  audioRef,
  onToggle,
  onPrev,
  onNext,
  repeat,
  onRepeat,
  volume,
  onVolume,
  compact,
}: {
  track: Track | null;
  playing: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  repeat: Repeat;
  onRepeat: () => void;
  volume: number;
  onVolume: (v: number) => void;
  compact: boolean;
}) {
  const waveRef = useRef<HTMLDivElement>(null);
  const progRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const { w } = useSize(waveRef);

  // progress: written to the DOM on every frame while playing (no React renders)
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    let raf = 0;
    const write = () => {
      const d = a.duration || track?.audio?.duration || 0;
      const p = d ? a.currentTime / d : 0;
      if (progRef.current) progRef.current.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
      if (timeRef.current) timeRef.current.textContent = shortDuration(a.currentTime);
      waveRef.current?.setAttribute("aria-valuenow", String(Math.round(a.currentTime)));
    };
    const loop = () => {
      write();
      raf = requestAnimationFrame(loop);
    };
    if (playing) loop();
    else write();
    a.addEventListener("seeked", write);
    return () => {
      cancelAnimationFrame(raf);
      a.removeEventListener("seeked", write);
    };
  }, [playing, audioRef, track]);

  const seekTo = (clientX: number) => {
    const a = audioRef.current;
    const r = waveRef.current?.getBoundingClientRect();
    if (!a || !r || !track?.audio) return;
    const d = a.duration || track.audio.duration;
    a.currentTime = Math.min(d, Math.max(0, ((clientX - r.left) / r.width) * d));
  };
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !track?.audio) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
    const move = (ev: PointerEvent) => seekTo(ev.clientX);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const a = audioRef.current;
    if (!a) return;
    if (e.key === "ArrowRight") a.currentTime = Math.min(a.duration || 0, a.currentTime + 5);
    else if (e.key === "ArrowLeft") a.currentTime = Math.max(0, a.currentTime - 5);
    else return;
    e.preventDefault();
  };

  return (
    <footer className={`shrink-0 border-t border-line bg-g2 ${compact ? "p-2" : "px-3 py-2"}`} data-testid="now-playing">
      <div className={`flex items-center gap-3 ${compact ? "flex-wrap" : ""}`}>
        <div className="flex min-w-0 items-center gap-2.5" style={{ width: compact ? "100%" : 220 }}>
          <div className="size-11 shrink-0 overflow-hidden rounded-[2px] bg-g4">
            {/* eslint-disable-next-line @next/next/no-img-element -- artwork */}
            {track && <img src={track.artwork.src} alt={track.artwork.alt} className="h-full w-full object-cover" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs text-fg">{track?.title ?? "Not playing"}</p>
            <p className="truncate text-2xs text-muted">{track?.artist ?? "Choose a track"}</p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <ToolButton label="Previous track" onClick={onPrev} disabled={!track}><Icon.stepBack /></ToolButton>
          <ToolButton label={playing ? "Pause (Space)" : "Play (Space)"} onClick={onToggle} className="size-9 text-fg">
            {playing ? <Icon.pause /> : <Icon.play />}
          </ToolButton>
          <ToolButton label="Next track" onClick={onNext} disabled={!track}><Icon.stepFwd /></ToolButton>
          <ToolButton label={`Repeat: ${repeat}`} pressed={repeat !== "off"} onClick={onRepeat}>
            <span className="meta text-2xs">{repeat === "one" ? "↻1" : "↻"}</span>
          </ToolButton>
        </div>
        {track?.rights === "embed" && track.embed ? (
          <iframe src={track.embed.url} title={track.embed.title} className="h-20 min-w-0 flex-1 rounded-[3px] bg-g3" allow="autoplay" />
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span ref={timeRef} className="meta w-9 text-right text-2xs text-muted">0:00</span>
            <div
              ref={waveRef}
              className="relative h-10 min-w-0 flex-1 cursor-pointer touch-none overflow-hidden rounded-[2px] bg-g3"
              onPointerDown={onPointerDown}
              onKeyDown={onKey}
              role="slider"
              tabIndex={track ? 0 : -1}
              aria-label="Position"
              aria-valuemin={0}
              aria-valuemax={Math.round(track?.audio?.duration ?? 0)}
              aria-valuenow={0}
              data-testid="music-scrubber"
            >
              {track?.audio?.peaks && w > 0 && <Waveform src={track.audio.peaks} width={w} height={40} color="rgba(233,231,226,0.35)" />}
              <div ref={progRef} className="pointer-events-none absolute inset-0 bg-accent/15" style={{ clipPath: "inset(0 100% 0 0)" }} data-testid="music-progress">
                {track?.audio?.peaks && w > 0 && (
                  <div className="absolute inset-0" style={{ width: w }}>
                    <Waveform src={track.audio.peaks} width={w} height={40} color="var(--os-accent)" />
                  </div>
                )}
              </div>
            </div>
            <span className="meta w-9 text-2xs text-faint">{track?.audio ? shortDuration(track.audio.duration) : "0:00"}</span>
          </div>
        )}
        {!compact && (
          <label className="flex items-center gap-1.5 text-muted">
            <Icon.speaker />
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => onVolume(Number(e.target.value) / 100)}
              aria-label="Volume"
              className="h-1 w-20 accent-[var(--os-accent)]"
            />
          </label>
        )}
      </div>
      {track?.sample && <p className="mt-1 text-2xs text-faint">Sample track: generated test tones, not a release.</p>}
    </footer>
  );
}
