/**
 * A file or folder icon drawn in code: folder tab, or a page with the extension on it.
 * Original artwork; colours come from the identity tokens.
 */
export function FileIcon({ kind, ext = "", size = 40 }: { kind: "folder" | "file" | "trash"; ext?: string; size?: number }) {
  if (kind === "folder")
    return (
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
        <path d="M4 11a2 2 0 0 1 2-2h9l3 3h16a2 2 0 0 1 2 2v17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" className="fill-g5" />
        <path d="M4 15h32v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" className="fill-g6" />
        <path d="M4 15h32" className="stroke-accent" strokeOpacity=".55" />
      </svg>
    );
  if (kind === "trash")
    return (
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" fill="none" className="stroke-muted" strokeWidth="1.6">
        <path d="M9 12h22M16 12V9h8v3M12 12l1.5 20h13L28 12M17.5 17v10M22.5 17v10" />
      </svg>
    );
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <path d="M9 4h15l7 7v25H9z" className="fill-g6" />
      <path d="M24 4v7h7" className="fill-g4" />
      <rect x="9" y="24" width="22" height="9" className="fill-g3" />
      <text x="20" y="31" textAnchor="middle" fontSize="6.5" className="fill-accent font-mono uppercase">
        {ext.slice(0, 6)}
      </text>
    </svg>
  );
}
