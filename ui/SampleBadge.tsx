/** Visible marker for development content. Never remove it from a sample record's views. */
export function SampleBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`meta inline-flex items-center rounded-input bg-sample px-1 py-px font-semibold text-black ${className}`} title="Development sample, not portfolio work">
      Sample
    </span>
  );
}
