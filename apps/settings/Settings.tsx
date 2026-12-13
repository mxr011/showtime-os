"use client";
import { useRef, useState } from "react";
import { openApp, previewSound, resetComputer, restart, setPrefs, SYSTEM_OPTIONS, usePrefs, useSystemInfo, useTrash, WallpaperPreview, type AppProps } from "@/os/api";
import { useFocusOnMount } from "@/ui/editor/useSize";

type Section = "appearance" | "sound" | "keyboard" | "system";
const SECTIONS: { id: Section; label: string }[] = [
  { id: "appearance", label: "Appearance" },
  { id: "sound", label: "Sound" },
  { id: "keyboard", label: "Keyboard" },
  { id: "system", label: "System" },
];

/**
 * Settings: the visitor's own preferences for this computer, stored in this browser only.
 * Every control writes through the OS API, so the desktop updates as you change it.
 */
export default function Settings({ layout }: AppProps) {
  const prefs = usePrefs();
  const info = useSystemInfo();
  const trash = useTrash();
  const [section, setSection] = useState<Section>("appearance");
  const [confirmReset, setConfirmReset] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);
  const compact = layout === "compact";

  return (
    <div ref={rootRef} tabIndex={-1} className={`flex h-full min-h-0 bg-g1 outline-none ${compact ? "flex-col" : ""}`} data-testid="settings" data-layout={layout}>
      <nav className={compact ? "flex shrink-0 gap-1 overflow-x-auto border-b border-line p-2" : "w-44 shrink-0 border-r border-line bg-g2 p-2"} aria-label="Settings sections">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            aria-current={section === s.id ? "page" : undefined}
            className={`flex h-7 shrink-0 items-center rounded-control px-2.5 text-left text-xs ${compact ? "" : "w-full"} ${section === s.id ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 max-md:p-4" data-testid={`settings-${section}`}>
        {section === "appearance" && (
          <>
            <Heading title="Layout" note="Where the system controls live." />
            <div className="mt-3 grid grid-cols-2 gap-2 max-sm:grid-cols-1" role="radiogroup" aria-label="Layout">
              {SYSTEM_OPTIONS.layouts.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={prefs.layout === l.id}
                  onClick={() => setPrefs({ layout: l.id })}
                  className={`rounded-control border px-3 py-2 text-left ${prefs.layout === l.id ? "border-accent/70 bg-g3" : "border-line hover:bg-g3"}`}
                  data-layout-option={l.id}
                >
                  <span className="block text-xs text-fg">{l.name}</span>
                  <span className="block text-2xs text-muted">{l.note}</span>
                </button>
              ))}
            </div>

            <Heading title="Wallpaper" note="Drawn in code, so it stays sharp at any size." className="mt-8" />
            <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3" role="radiogroup" aria-label="Wallpaper">
              {SYSTEM_OPTIONS.wallpapers.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  role="radio"
                  aria-checked={prefs.wallpaper === w.id}
                  onClick={() => setPrefs({ wallpaper: w.id })}
                  className="group text-left"
                  data-wallpaper-option={w.id}
                >
                  <span className={`relative block aspect-[16/10] overflow-hidden rounded-[4px] border ${prefs.wallpaper === w.id ? "border-accent ring-1 ring-accent" : "border-line-strong group-hover:border-fg/40"}`}>
                    <WallpaperPreview identity={prefs.identity} id={w.id} />
                  </span>
                  <span className={`mt-1.5 block text-xs ${prefs.wallpaper === w.id ? "text-fg" : "text-muted"}`}>{w.name}</span>
                </button>
              ))}
            </div>

            <Heading title="Identity" note="The look of this computer is still being decided. Try each one; Restart shows its start-up." className="mt-8" />
            <ul className="mt-3 space-y-1.5" role="radiogroup" aria-label="Identity">
              {SYSTEM_OPTIONS.identities.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={prefs.identity === d.id}
                    onClick={() => setPrefs({ identity: d.id })}
                    data-identity={d.id}
                    className={`flex w-full items-center gap-3 rounded-control border px-3 py-2 text-left ${prefs.identity === d.id ? "border-accent/70 bg-g3" : "border-line hover:bg-g3"}`}
                  >
                    <span className="size-3 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    <span className="text-xs text-fg">{d.name}</span>
                    <span className="truncate text-xs text-muted">{d.tagline}</span>
                    {prefs.identity === d.id && <span className="meta ml-auto text-2xs text-faint">current</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {section === "sound" && (
          <>
            <Heading title="System sounds" note="Start-up chime and notification tick. Music and video have their own volume." />
            <label className="mt-4 flex items-center gap-3 text-xs text-fg">
              <input type="checkbox" checked={prefs.sound} onChange={(e) => setPrefs({ sound: e.target.checked })} className="size-4 accent-[var(--os-accent)]" data-testid="settings-sound-toggle" />
              Play system sounds
            </label>
            <label className={`mt-4 flex items-center gap-3 text-xs ${prefs.sound ? "text-fg" : "text-faint"}`}>
              <span className="w-16">Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={prefs.volume}
                disabled={!prefs.sound}
                onChange={(e) => setPrefs({ volume: Number(e.target.value) })}
                onPointerUp={previewSound}
                onKeyUp={previewSound}
                className="w-48 accent-[var(--os-accent)]"
                aria-valuetext={`${Math.round(prefs.volume * 100)} percent`}
                data-testid="settings-volume"
              />
              <span className="meta w-10 text-right text-2xs text-muted">{Math.round(prefs.volume * 100)}%</span>
            </label>
            <button type="button" onClick={previewSound} disabled={!prefs.sound} className="mt-4 rounded-control border border-line-strong px-3 py-1 text-xs text-fg hover:bg-g4 disabled:text-faint">
              Play test sound
            </button>
          </>
        )}

        {section === "keyboard" && (
          <>
            <Heading title="Keyboard shortcuts" note="Alt is Option on a Mac." />
            <dl className="mt-4 grid grid-cols-[minmax(9rem,auto)_1fr] gap-x-6 gap-y-2 text-xs" data-testid="settings-shortcuts">
              {SYSTEM_OPTIONS.shortcuts.map((s) => (
                <div key={s.label} className="contents">
                  <dt>
                    <kbd className="meta rounded-input border border-line-strong bg-g3 px-1.5 py-0.5 text-2xs text-fg">{s.keys}</kbd>
                  </dt>
                  <dd className="text-muted">{s.label}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {section === "system" && (
          <>
            <Heading title={`${info.name} ${info.version}`} note={`${info.build} · ${info.apps.length} applications`} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => openApp("about")} className="rounded-control border border-line-strong px-3 py-1 text-xs text-fg hover:bg-g4">
                About This Computer
              </button>
              <button type="button" onClick={restart} className="rounded-control border border-line-strong px-3 py-1 text-xs text-fg hover:bg-g4" data-testid="settings-restart">
                Restart
              </button>
            </div>

            <Heading title="Reset this computer" note="Forget your wallpaper, identity, sound settings, open windows and Recycle Bin in this browser, and start up as a first-time visitor." className="mt-8" />
            {trash.length > 0 && <p className="mt-2 text-xs text-muted">{trash.length} {trash.length === 1 ? "file is" : "files are"} in the Recycle Bin.</p>}
            {!confirmReset ? (
              <button type="button" onClick={() => setConfirmReset(true)} className="mt-3 rounded-control border border-line-strong px-3 py-1 text-xs text-fg hover:bg-g4" data-testid="settings-reset">
                Reset…
              </button>
            ) : (
              <div role="alertdialog" aria-label="Confirm reset" className="mt-3 flex flex-wrap items-center gap-2 rounded-control border border-line-strong bg-g3 p-3 text-xs">
                <span className="flex-1 text-fg">Reset now? This page will reload.</span>
                <button type="button" onClick={() => setConfirmReset(false)} className="rounded-control px-2 py-1 text-muted hover:bg-g4 hover:text-fg" autoFocus>
                  Cancel
                </button>
                <button type="button" onClick={resetComputer} className="rounded-control bg-accent px-2 py-1 text-accent-fg" data-testid="settings-reset-confirm">
                  Reset
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Heading({ title, note, className = "" }: { title: string; note?: string; className?: string }) {
  return (
    <div className={className}>
      <h2 className="text-sm text-fg">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  );
}
