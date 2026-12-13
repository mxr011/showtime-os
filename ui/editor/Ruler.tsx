import { rulerStep, timecode } from "@/lib/edit/sequence";

/**
 * Time ruler: major ticks with timecode labels, minor ticks between. Drawn for the whole
 * content width (sequences here are minutes, not hours, so DOM ticks stay cheap).
 */
export function Ruler({ duration, pps, width, height = 22 }: { duration: number; pps: number; width: number; height?: number }) {
  const { major, minor } = rulerStep(pps);
  const end = Math.max(duration, width / pps);
  const majors: number[] = [];
  for (let t = 0; t <= end + 1e-6; t += major) majors.push(Math.round(t * 1000) / 1000);
  const minorPx = minor * pps;
  return (
    <div
      className="relative shrink-0 border-b border-line bg-g3"
      style={{
        width,
        height,
        backgroundImage: `repeating-linear-gradient(to right, rgb(255 255 255 / 0.16) 0 1px, transparent 1px ${minorPx}px)`,
        backgroundSize: `100% 4px`,
        backgroundPosition: "0 100%",
        backgroundRepeat: "repeat-x",
      }}
      aria-hidden="true"
    >
      {majors.map((t) => (
        <div key={t} className="absolute top-0 bottom-0 border-l border-line-strong" style={{ left: t * pps }}>
          <span className="meta absolute top-0.5 left-1 text-2xs whitespace-nowrap text-muted">{label(t, major)}</span>
        </div>
      ))}
    </div>
  );
}

function label(t: number, step: number) {
  const tc = timecode(t);
  // drop the hours when unused; keep frames only when steps are under a second
  const short = tc.startsWith("00:") ? tc.slice(3) : tc;
  return step < 1 ? short : short.slice(0, -3);
}
