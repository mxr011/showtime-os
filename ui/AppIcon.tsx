import type { CSSProperties } from "react";
import type { GlyphName, IconSpec } from "@/os/types";

/**
 * Original app icons. Creative apps show a two-letter code; system apps a line glyph.
 * The tile's shape and treatment come from the active identity (globals.css, .app-icon).
 * No third-party artwork.
 */
export function AppIcon({ icon, size = 48, className = "" }: { icon: IconSpec; size?: number; className?: string }) {
  const style = { "--tint": icon.tint, width: size } as CSSProperties;
  return (
    <span className={`app-icon ${className}`} style={style} aria-hidden="true">
      <span className="app-icon__inner">
        {"code" in icon ? (
          <span className="app-icon__code" style={{ fontSize: size * 0.36 }}>
            {icon.code}
          </span>
        ) : (
          <Glyph name={icon.glyph} size={size * 0.5} />
        )}
      </span>
    </span>
  );
}

const paths: Record<GlyphName, React.ReactNode> = {
  documents: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 15h6M9 18h4" />
    </>
  ),
  music: (
    <>
      <path d="M4 12h1M7 8v8M10 5v14M13 9v6M16 7v10M19 11v2" />
    </>
  ),
  about: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  experiments: (
    <>
      <path d="M4 12c2.5-6 5.5-6 8 0s5.5 6 8 0" />
      <path d="M4 12c2.5 6 5.5 6 8 0s5.5-6 8 0" opacity="0.5" />
    </>
  ),
  "recycle-bin": (
    <>
      <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />
      <path d="M10.5 10.5v6M13.5 10.5v6" />
    </>
  ),
  explorer: (
    <>
      <path d="M3 6h6l2 2h10v11H3z" />
      <path d="M3 11h18" />
    </>
  ),
  terminal: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="M7 10l3 2-3 2M12 15h5" />
    </>
  ),
  settings: (
    <>
      <path d="M5 7h14M5 12h14M5 17h14" />
      <circle cx="9" cy="7" r="1.6" fill="currentColor" />
      <circle cx="15" cy="12" r="1.6" fill="currentColor" />
      <circle cx="11" cy="17" r="1.6" fill="currentColor" />
    </>
  ),
  "test-pattern": (
    <>
      <path d="M4 5h16v11H4z" />
      <path d="M7 5v11M10 5v11M13 5v11M16 5v11M4 19h16" />
    </>
  ),
};

export function Glyph({ name, size = 16 }: { name: GlyphName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square">
      {paths[name]}
    </svg>
  );
}
