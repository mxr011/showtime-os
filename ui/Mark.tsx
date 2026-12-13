import type { IdentityId } from "@/os/identity";

/**
 * The OS mark for each identity direction (provisional, see docs/identity/directions.md).
 * - Kelvin: a dial cut by one diagonal, half graphite, half lit.
 * - Slate: a clapper reduced to a frame and two strokes.
 * - Umbra: a disc eclipsed by a second disc, leaving a crescent of light.
 * Drawn in currentColor + the identity accent, so they work at 14 px and at boot size.
 */
export function Mark({ identity, size = 16, className = "" }: { identity: IdentityId; size?: number; className?: string }) {
  const common = { width: size, height: size, viewBox: "0 0 32 32", className, "aria-hidden": true } as const;
  if (identity === "kelvin") {
    return (
      <svg {...common} fill="none">
        <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6.8 25.2A13 13 0 0 1 25.2 6.8Z" fill="currentColor" opacity="0.92" data-mark-lit />
        <path d="M6.8 25.2 25.2 6.8" stroke="var(--os-accent)" strokeWidth="1.5" />
      </svg>
    );
  }
  if (identity === "slate") {
    return (
      <svg {...common} fill="none">
        <rect x="4" y="12" width="24" height="15" stroke="currentColor" strokeWidth="1.5" />
        <g data-mark-clapper>
          <path d="M4 8.5 27 4.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 7.4 12 10.8M17 6.2 19 9.6" stroke="var(--os-accent)" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }
  return (
    <svg {...common} fill="none">
      <defs>
        <mask id={`umbra-${size}`}>
          <rect width="32" height="32" fill="#fff" />
          <circle cx="19" cy="14.5" r="11" fill="#000" data-mark-shadow />
        </mask>
      </defs>
      <circle cx="16" cy="16" r="12" fill="currentColor" mask={`url(#umbra-${size})`} />
      <circle cx="16" cy="16" r="12" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
    </svg>
  );
}
