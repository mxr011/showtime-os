# Status

Updated 2026-12-13.

## Done
- **Phase 00:** repository and structure; design tokens (graphite foundation + three identity token sets); content model, validator and production sample guard; one-way import script with approval list and report (13 candidates, 7 excluded drafts, 0 approved); sample content (3 records, labelled); unit tests (`node:test`) and end-to-end tests (Playwright); ADRs 0001–0005; README and CLAUDE.md; three identity directions, live and switchable; initial icon direction (original tiles per identity).
- **Phase 01:** boot sequence (3.6 s first visit, 1.1 s returning, still frame under reduced motion, skip with any key or click, credit line); desktop shell with code-drawn wallpapers (3 per identity); system bar with system, app, File, Window and Help menus and a minute-aligned clock; dock/taskbar with running and focus indicators and context menus; desktop icons (select, double-click, tap, keyboard, right-click); window manager (open, close, minimise, maximise, restore, drag, resize from 8 edges, focus and stacking, cycling, shortcuts, clamping on screen changes, drag-from-maximised); notifications; session restore per tab; mobile shell (home grid, full-screen apps, home, app switcher); Test Pattern development app.

## Outstanding
- Vercel project connection (Marlon: dashboard import) and first preview.
- Identity decision (name, mark, accent) → then remove the review switcher.
- Content approval list for the Showtime import.
- Phase 02: Premiere Pro, After Effects, Photoshop with shared VideoSurface / Timeline / PlaybackControls and media e2e tests.

## Known issues
- Startup and notification sounds are synthesised placeholders (Phase 05 sound design).
- The desktop shell is mouse/keyboard-first; tablets in portrait below 768 px get the mobile shell.
- Test Pattern is a development app and must be removed before release.

## Next
Phase 02, starting with the shared media components and Premiere Pro.
