"use client";
import type { IdentityId } from "../identity";

/**
 * Wallpapers are drawn in code (CSS + SVG): resolution-independent, a few hundred bytes,
 * and static, so an idle desktop costs no GPU time.
 * "signature" is the active identity's own wallpaper; the others follow its accent.
 */
export const WALLPAPERS = [
  { id: "signature", name: "Signature" },
  { id: "falloff", name: "Falloff" },
  { id: "graphite", name: "Graphite" },
] as const;
export type WallpaperId = (typeof WALLPAPERS)[number]["id"];
export const wallpaperOrDefault = (id: string): WallpaperId => (WALLPAPERS.some((w) => w.id === id) ? (id as WallpaperId) : "signature");

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

export function Wallpaper({ identity, id }: { identity: IdentityId; id: WallpaperId }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-g0" aria-hidden="true" data-wallpaper={id}>
      {id === "signature" && identity === "kelvin" && <KelvinFalloff />}
      {id === "signature" && identity === "slate" && <SlateFrame />}
      {id === "signature" && identity === "umbra" && <UmbraRing />}
      {id === "falloff" && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 55% at 78% 92%, color-mix(in oklab, var(--os-accent) 22%, transparent), transparent 70%), radial-gradient(50% 45% at 8% 0%, rgb(255 255 255 / 0.05), transparent 70%), linear-gradient(180deg, #111113, #0b0b0c)",
          }}
        />
      )}
      {id === "graphite" && <div className="absolute inset-0" style={{ background: "radial-gradient(120% 90% at 50% 0%, #1d1d21, #0b0b0c 70%)" }} />}
      <div className="absolute inset-0 opacity-[0.035] mix-blend-screen" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}

/** A pool of tungsten light falling across graphite, with a faint daylight fill opposite. */
function KelvinFalloff() {
  return (
    <div
      className="absolute inset-0"
      style={{
        background: [
          "radial-gradient(38% 52% at 74% 64%, rgb(227 162 93 / 0.26), rgb(227 162 93 / 0.07) 45%, transparent 72%)",
          "radial-gradient(22% 30% at 76% 60%, rgb(255 222 180 / 0.10), transparent 70%)",
          "radial-gradient(45% 40% at 6% 4%, rgb(200 214 235 / 0.06), transparent 70%)",
          "linear-gradient(160deg, #121214 0%, #0c0c0d 60%, #0a0a0b 100%)",
        ].join(","),
      }}
    />
  );
}

/** A film frame: frame lines, perforations and edge code. Real stills from the work sit inside it later. */
function SlateFrame() {
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 1000">
      <rect width="1600" height="1000" fill="#0d0d0e" />
      <rect x="150" y="150" width="1300" height="700" fill="#121214" stroke="rgb(233 231 226 / 0.10)" />
      <rect x="230" y="195" width="1140" height="610" fill="none" stroke="rgb(233 231 226 / 0.06)" strokeDasharray="6 8" />
      {Array.from({ length: 22 }, (_, i) => (
        <g key={i} fill="rgb(233 231 226 / 0.05)">
          <rect x={150 + i * 60} y="96" width="26" height="22" rx="3" />
          <rect x={150 + i * 60} y="882" width="26" height="22" rx="3" />
        </g>
      ))}
      <path d="M790 500h20M800 490v20" stroke="rgb(255 90 71 / 0.55)" strokeWidth="1.5" />
      <text x="150" y="940" fill="rgb(233 231 226 / 0.22)" fontFamily="var(--font-mono)" fontSize="14" letterSpacing="3">
        SLATE  KN 44 1207 0001  +00  ▸  TAKE 01
      </text>
      <text x="1450" y="940" textAnchor="end" fill="rgb(255 90 71 / 0.5)" fontFamily="var(--font-mono)" fontSize="14" letterSpacing="3">
        00:00:00:00
      </text>
    </svg>
  );
}

/** A thin ring of moonlight through near-black haze. */
function UmbraRing() {
  return (
    <div className="absolute inset-0" style={{ background: "radial-gradient(70% 70% at 64% 46%, #131620, #0a0a0c 65%)" }}>
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 1000">
        <defs>
          <radialGradient id="umbra-haze" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.55" stopColor="#bfd2ff" stopOpacity="0" />
            <stop offset="0.7" stopColor="#bfd2ff" stopOpacity="0.07" />
            <stop offset="1" stopColor="#bfd2ff" stopOpacity="0" />
          </radialGradient>
          <mask id="umbra-crescent">
            <circle cx="1020" cy="460" r="232" fill="#fff" />
            <circle cx="1046" cy="442" r="226" fill="#000" />
          </mask>
        </defs>
        <circle cx="1020" cy="460" r="420" fill="url(#umbra-haze)" />
        <circle cx="1020" cy="460" r="232" fill="#dfe8ff" fillOpacity="0.55" mask="url(#umbra-crescent)" />
        <circle cx="1020" cy="460" r="232" fill="none" stroke="#bfd2ff" strokeOpacity="0.08" />
      </svg>
    </div>
  );
}
