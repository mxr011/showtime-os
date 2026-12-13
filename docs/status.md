# Status

Updated 2026-12-13.

## Done
- **Phase 00:** repository and structure; design tokens (graphite foundation + three identity token sets); content model, validator and production sample guard; one-way import script with approval list and report (13 candidates, 7 excluded drafts, 0 approved); sample content (3 records, labelled); unit tests (`node:test`) and end-to-end tests (Playwright); ADRs 0001–0005; README and CLAUDE.md; three identity directions, live and switchable; initial icon direction (original tiles per identity).
- **Phase 01:** boot sequence (3.6 s first visit, 1.1 s returning, still frame under reduced motion, skip with any key or click, credit line); desktop shell with code-drawn wallpapers (3 per identity); system bar with system, app, File, Window and Help menus and a minute-aligned clock; dock/taskbar with running and focus indicators and context menus; desktop icons (select, double-click, tap, keyboard, right-click); window manager (open, close, minimise, maximise, restore, drag, resize from 8 edges, focus and stacking, cycling, shortcuts, clamping on screen changes, drag-from-maximised); notifications; session restore per tab; mobile shell (home grid, full-screen apps, home, app switcher); Test Pattern development app.

- **Content:** all 13 published Showtime projects imported (approved 13 Dec); development samples `sample-edit`, `sample-motion` set to draft. Real durations, audio flags and waveforms via `npm run probe:media`.
- **Deployment:** Vercel project `showtime-os` (team MXR World) builds previews; `vercel.json` pins framework, install and build so dashboard overrides can't break them.
- **Phase 02:** shared editing layer (`lib/edit/sequence.ts` pure model, `ui/editor/` Transport clock, panels, ruler, waveform, info). **Premiere Pro:** project bins by category, sequences built from each project's real media, program monitor, timeline with filmstrip clips and real waveforms, scrub/seek, frame step, edit jumps, J/K/L, zoom (keys, slider, Alt-wheel, zoom tool), hand tool, linked Vimeo films, audio meters from real peaks. **After Effects:** compositions by category, viewer with transparency grid and safe zones, layer timeline whose eye/solo switches change what plays, looping preview. **Photoshop:** Recent home, document tabs, layers from real stills with visibility and opacity, pan/zoom, eyedropper sampling real pixels. Compact layouts on phones.

- **Phase 03:** **Illustrator** (artboards on a pasteboard, SVG groups as real layers with visibility and selection bounds, Outline view Ctrl/⌘ Y, pan/zoom, artboard navigation); **Documents** (folders, page reader with zoom, slide decks with thumbnail rail and keyboard); **Music** (library folders, owned audio as background media that keeps playing when minimised, real-waveform scrubber, repeat, volume, OS media keys; embeds for third-party material); **About This Computer** (system overview, profile, contact, credits and non-affiliation); **Experiments** (category filter, hover previews, viewer). `useSystemInfo()` added to `os/api.ts`. Development content: `sample-vector`, `sample-motion` (Experiments only), two documents, two generated tone tracks; profile drafted from the published Showtime About copy (kept `sample` until Marlon confirms).
- **Marlon's assets (13 Dec):** six MXR original productions and Stay (MXR Soul ReFix) in Music (refix self-hosted by Marlon's decision, original credited); MXR release artwork (15 covers, designed by Marlon) in Photoshop; MXR wordmark traced to SVG in Illustrator; studio portraits on About. Replaced samples set to draft.
- **Phase 04:** **Files** (folder tree, breadcrumbs, back/forward/up, icon and list views with real thumbnails, filter, multi-select, open in the owning app, Delete to the Recycle Bin, keyboard); **Recycle Bin** (restore, restore all, empty with confirmation; per browser, nothing really deleted); **Terminal** (`lib/terminal/shell.ts`: ls, cd, pwd, tree, open, cat, find, rm, apps, whoami, about, date, echo, clear, exit, history; tab completion); **Settings** (wallpaper with live previews, identity, system sounds and volume, keyboard shortcuts, restart, reset this computer); **System search** (`lib/content/search.ts`; Alt+S, `/`, or the system-bar magnifier; apps, projects, music, documents, folders; keyboard). Single-instance apps now switch to a requested document (Music cues a track, Experiments opens its viewer).
- **Phase 05 (in progress):** larger type scale (root 18px, UI 15.75px, metadata 13.5px; Marlon found the original too small), bigger chrome and default windows, windows always open inside the work area; close fades out (Web Animations, skipped under reduced motion), menus ease in; sound design: two-note notification, paper rustle when emptying the bin, a low double tap when something is refused (Terminal errors). Opening, closing and moving stay silent. **Taskbar layout** (Windows-style: Start menu with apps, featured work, owner, Settings and power; search pill; centred apps; tray with sound toggle, clock and date, show desktop; Alt+X opens Start), switchable in Settings › Appearance or with `?layout=taskbar`; default stays the classic menu bar and dock until Marlon chooses.

## Outstanding
- Identity: Kelvin is the working look (13 Dec); Marlon wants it closer to Windows later. Final name/mark still open, review switcher stays until then.
- Some imported projects may become richer "premium" profiles (Marlon, 13 Dec): to define.
- Photoshop shows stills from films under "Film stills"; real key visuals/compositing work to be supplied.

## Known issues
- Timeline scrubbing seeks the delivery files (keyframes every 2–10 s); `scrubSrc` short-GOP encodes would make it frame-accurate during drags at the cost of extra media weight.
- Razor, Type, Marquee and Brush tools are shown disabled (honest about scope).
- The desktop shell is mouse/keyboard-first; tablets in portrait below 768 px get the mobile shell.
- Test Pattern is a development app and must be removed before release.

- Real content for Documents and Experiments (still samples), plus skills, software and experience for the profile; cover years to confirm; photographer credit for the portraits.

## Next
Phase 05: motion, sound design and polish (Windows-leaning look per Marlon), then release preparation.
