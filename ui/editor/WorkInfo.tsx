import type { Work } from "@/lib/content/types";
import { SampleBadge } from "@/ui/SampleBadge";

/** Facts about a project, exactly as recorded in content. Shared by the creative apps' info panels. */
export function WorkInfo({ work }: { work: Work }) {
  const rows: [string, string | undefined][] = [
    ["Client", work.client],
    ["Year", String(work.year)],
    ["Role", work.role.join(", ")],
  ];
  return (
    <div className="selectable absolute inset-0 overflow-y-auto px-3 py-2.5" data-testid="work-info">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-medium text-fg">{work.title}</h2>
        {work.sample && <SampleBadge />}
      </div>
      <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 text-xs">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-faint">{k}</dt>
              <dd className="text-muted">{v}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-3 text-xs text-fg/90">{work.summary}</p>
      {work.description.map((p, i) => (
        <p key={i} className="mt-2 text-xs leading-relaxed text-muted">
          {p}
        </p>
      ))}
      {!!work.credits?.length && (
        <>
          <h3 className="meta mt-4 text-2xs text-faint">Credits</h3>
          <dl className="mt-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-x-2 gap-y-0.5 text-xs">
            {work.credits.map((c, i) => (
              <div key={i} className="contents">
                <dt className="truncate text-faint">{c.role}</dt>
                <dd className="text-muted">{c.name}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {!!work.links?.length && (
        <ul className="mt-3 space-y-0.5 text-xs">
          {work.links.map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-2 hover:underline">
                {l.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
