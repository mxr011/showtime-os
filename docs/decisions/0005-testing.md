# ADR 0005: Testing strategy

Date: 2026-12-13 · Status: accepted

- **Unit (`node:test`, built into Node, no dependency):** reducers, gesture geometry, persistence parsing, content validation, queries, archive. Run with `npm test` (part of `npm run check`).
- **End-to-end (`@playwright/test` 1.63.0, the one test dependency; pinned to the pre-installed browser):** boot, window management, persistence, responsive shells. Media suites (playback, scrub, fullscreen, audio, music while minimised) are added with the media apps in Phases 02 and 03.
- **Every phase:** check, build, e2e, then manual interaction checks on the Vercel preview.
