# Creative OS (repo: showtime-os, working name) — CLAUDE.md

A browser-based operating system that is itself the portfolio piece. Visitors boot a computer, use a desktop, open apps, browse files and find the work inside. **"This is a real computer environment. Explore it."**, never "a portfolio website with desktop graphics".

This is an **independent creative experiment**: its own repo, Vercel project, identity and roadmap. **Project Showtime** (`mxr011/project-showtime`, marlon-mosadi.vercel.app) stays Marlon's primary portfolio and is never modified from here. **Never touch MXR World.**

## Operating rules (non-negotiable)

- **Nothing reaches production without Marlon's explicit approval.** `main` = production once Vercel is connected. Work on branches (`phase-NN/...`, `content/...`, `fix/...`), review on Vercel previews, merge only with approval.
- **Pause for approval before:** finalising the OS name/logo, committing to the final identity, importing any portfolio content, irreversible infrastructure changes, anything going to production.
- **Content honesty:** never invent clients, credits, dates, descriptions or achievements. Development content is `"sample": true`, shows a visible SAMPLE badge, and `npm run validate:production` (run automatically on Vercel production builds) blocks it.
- **Adobe:** original icon interpretations only; real app names used descriptively with the non-affiliation line ("An interface simulation inspired by Adobe X. Not affiliated with or endorsed by Adobe."). No Adobe artwork or assets.
- **Music:** self-host originals Marlon owns (`rights: "owned"`). Marlon decided (13 Dec 2026) to self-host his own refixes of other songs as `rights: "refix"`, always crediting the source in `original` ({title, artist}). Other third-party material (DJ mixes, edits): authorised embeds (`rights: "embed"`) or omitted.
- **No new dependencies** without a stated reason. Runtime deps: next, react, react-dom. Dev: Tailwind, TypeScript, ESLint, @playwright/test (exact version 1.63.0 = the pre-installed browser).
- Every phase: `npm run check`, `npm run build`, `npm run test:e2e`, manual checks on the preview. A feature is done when it is tested, not when it renders.

## Stack

Next.js 16 (App Router, Turbopack, one static route) · React 19 · TypeScript strict · Tailwind CSS 4 (`@theme inline`) · Web Animations API for OS motion (GSAP may be added for Phase 02+ app animation if it earns its weight) · HTML5 video/audio · Web Audio for synthesised system sounds.
Next 16: `next lint` is gone (ESLint CLI); `images.qualities` is restricted to `[60, 75, 90]`. Read `node_modules/next/dist/docs/` before using unfamiliar APIs.

## Commands

| Command | What |
|---|---|
| `npm run dev` | Dev server (localhost:3000) |
| `npm run check` | validate + typecheck + lint + unit tests: **run before every commit** |
| `npm run build` | Production build |
| `npm run test:e2e` | Playwright suite (builds nothing: run `npm run build` first; it starts `next start` on :3200) |
| `npm test` | Unit tests (`node:test`, no dependency) |
| `npm run validate` / `validate:production` | Content + media checks / also fails on sample content |
| `npm run import:showtime -- --from ../project-showtime` | One-way import of **approved** projects; always rewrites `content/import/report.md` |
| `npm run probe:media` (`-- --check`) | Fill video `duration`/`hasAudio` and write real waveform `peaks` files (ffprobe/ffmpeg). Run after every import |
| `scripts/media.sh film|loop|mobile|still|composite|scrub|audio|peaks|info` | ffmpeg presets (`scrub` = short-GOP encode for timelines) |

## Architecture: three layers, one-way dependencies

```
content (lib/content, content/)  ←  apps (apps/*)  ←  os (os/*)
                      ui/ (shared building blocks) is used by apps and os
```

- **OS (`os/`)**: `store/` (createStore + pure reducers: `windows.ts`, `system.ts`; React bindings in `store/index.ts`), `boot/`, `shell/` (`OS.tsx` root island, `DesktopShell`, `MobileShell` < 48rem, `useViewport`), `desktop/` (icons, wallpapers), `window/` (Window, WindowLayer, AppHost, pure `gestures.ts`), `dock/`, `systembar/`, `menus/` (MenuList, ContextMenu), `notifications/`, `media/` (MediaSession, synthesised sounds), `registry.ts`, `commands.ts`, `keyboard.ts`, `persistence.ts`, `identity.ts`, **`api.ts` = the only OS surface apps may import** (`useWindow`, `openApp`, `notify`, `useCatalog`, `useMediaElement`, `useSystemInfo`, `useArchive`/`useFullArchive`, `useSearchIndex`, `openSearch`, trash and prefs helpers). `search/` = system search overlay.
- **Apps (`apps/<id>/`)**: `manifest.ts` (id, name, icon, sizes, singleInstance, desktop/dock, phase, `simulates`, `load`) + the view. The view is code-split (`lazy(manifest.load)`), loaded on first open. **Apps never import other apps.** Unbuilt apps load `ui/AppPending`.
- **Content (`lib/content/`, `content/`)**: `types.ts` (Work, DocumentRecord, Track, Profile, Catalog, app categories, archive folders), `schema.ts` (validator), `load.ts` (fs; server/scripts only), `queries.ts` (pure, for apps), `archive.ts` (Creative Archive virtual file system for File Explorer). Records: `content/work/<slug>.json`, `content/documents/`, `content/music/`, `content/profile.json`.
- **Editing layer (Phase 02):** `lib/edit/sequence.ts` (pure: sequences, edit points, timecode, ruler steps; unit-tested) and `ui/editor/` (`Transport` playback clock: one reused `<video>`, coalesced scrub seeks, DOM writers via `useTimeWriter` so playback never re-renders React; `Panel`, `ToolButton`, `NotAffiliated`, `Ruler`, `Waveform`, `WorkInfo`, icons). Creative apps build on these, never on each other.
- `app/page.tsx` loads the catalog on the server and passes it to `<OS>`; apps read it with `useCatalog()` + query functions.

### Window manager rules
- Pointer Events + pointer capture; during drag/resize the element's style is written directly, committed to the store on release. **No React render per pointer move.**
- Stacking = `order` array (bottom→top); DOM order is stable (by creation) so focus never remounts a window.
- Minimised windows stay mounted (`inert`, hidden) so app state survives; their foreground media is paused via `MediaSession.pauseWithin`. Music registers as background.
- Default layout = Windows-style taskbar (`os/taskbar/`, 52px at the bottom; Start menu, Alt+X). Window menu = title-bar icon (`win-menu`) or right-click on the title bar. The classic system bar + dock remains behind `?layout=classic`.
- Maximised = the work area above the taskbar (or between system bar 34px and dock 84px in classic). Bounds clamp on every viewport change.
- Shortcuts use `e.code`: Alt+` / Alt+Shift+` cycle, Alt+W close, Alt+M minimise, Alt+↑ maximise, Alt+D show desktop, Alt+S or `/` search. Single-instance apps reuse their window and remount on a new `docId`. Title bar: arrows move, Shift+arrows resize, Enter maximises. Esc closes menus.
- `data-window-id`, `data-state`, `data-bounds`, `data-focused` exist for tests; `window.__os` exposes the stores read-only.

### Identity (open until Marlon decides)
Three directions (`docs/identity/directions.md`): **Kelvin** (warm calibration, amber), **Slate** (cut and sync, tally red), **Umbra** (night gallery, moonlight). Tokens per `[data-identity]` in `app/globals.css`; names/versions in `os/identity.ts`; marks in `ui/Mark.tsx`; wallpapers in `os/desktop/Wallpaper.tsx`; boot variants in `os/boot/BootSequence.tsx`; sounds in `os/media/sounds.ts`. Kelvin is the provisional default. Review: system menu → Identity, or `?identity=slate`, then Restart to see its boot.

## Design system (foundation, fixed)
Graphite ramp `g0…g6` · text `fg` / `muted` (≥ 4.5:1) / `faint` (disabled/decoration only) · hairlines `line`, `line-strong` · `accent` (identity) · `sample` (yellow badge only). Radii: window 6 / control 4 / input 2. UI type 12px (`text-ui`), mono `meta` for metadata/timecode. Two-layer window shadows, stronger when focused. **Avoid:** neon, gaming/sci-fi looks, heavy glass, over-rounding, decoration without purpose, idle animation loops.

## Content workflow
1. Marlon approves a project → add its slug to `content/import/approved.json` (optionally `apps`/`archive` overrides).
2. `npm run import:showtime -- --from ../project-showtime` copies JSON + media (paths `/media/projects/x` → `/media/work/x`) and rewrites the report.
3. `npm run probe:media` (durations, audio, waveforms), then `npm run check`, review, commit on a `content/...` branch.
New original records: copy a sample, set real facts, remove `sample`, place it with `apps[]` and `archive`.

## Media
Web-ready media only in `public/media/` (`work/`, `audio/`, `docs/`, `os/`). Masters stay out of git (`media-source/` is ignored). Every video has a poster; timelines use `scrubSrc` (short-GOP); loops are silent; phones get `mobileSrc`. Files > ~20 MB → external hosting.

## Status and decisions
`docs/status.md` (done / outstanding / known bugs / next) · `docs/decisions/` (ADRs) · architecture doc: https://claude.ai/artifact/2jQE43WqGLfMXVXteJSVny
