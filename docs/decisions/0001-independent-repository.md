# ADR 0001: Independent repository and deployment

Date: 2026-12-13 · Status: accepted (Marlon, 13 Dec 2026)

## Context
Project Showtime (`mxr011/project-showtime`) is Marlon's live portfolio; its `main` deploys to production and its design system is locked. The OS must be an independent creative experiment with its own identity.

## Decision
A separate repository (`showtime-os`, temporary name) and a separate Vercel project. No code, package or runtime dependency on Project Showtime. Content arrives only as copies through `scripts/import-showtime.ts`, and only for projects Marlon approves.

## Consequences
- The two sites can evolve, deploy and fail independently. They may link to each other later.
- Approved media is duplicated (about 158 MB available in Showtime). Long films should move to external video hosting before release to limit repo size and bandwidth.
- Content fixes made in Showtime need a re-import; the import report shows what changed.
