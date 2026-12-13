# Creative OS (working title)

An independent, browser-based creative operating system: boot a computer, use the desktop, open the apps, and find the work inside them. The operating system is the portfolio piece.

> In development. Name and visual identity are still being chosen (three directions: Kelvin, Slate, Umbra). Content marked **SAMPLE** is development material, not portfolio work.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run check          # content validation, types, lint, unit tests
npm run build && npm run test:e2e
```

Review the identity directions: system menu (top-left mark) → Identity, then Restart to see each boot. Or open `/?identity=slate`.

## Structure

- `os/`: the operating system (boot, desktop, windows, dock, menus, notifications, persistence)
- `apps/`: one folder per application, each code-split and loaded on first open
- `ui/`: shared building blocks
- `lib/content/` + `content/`: typed, validated content, independent of how apps render it
- `docs/`: status, architecture decisions, identity directions

Conventions and rules for contributors (human or AI) are in [CLAUDE.md](CLAUDE.md). Current progress is in [docs/status.md](docs/status.md).

## Not affiliated with Adobe

The creative applications are interface simulations inspired by Adobe After Effects, Premiere Pro, Photoshop and Illustrator, used descriptively. This project is not affiliated with or endorsed by Adobe, and uses no Adobe artwork.
