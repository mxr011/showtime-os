"use client";
import { useRef, useState } from "react";
import { useCatalog, useSystemInfo, type AppProps } from "@/os/api";
import { Mark } from "@/ui/Mark";
import { useFocusOnMount } from "@/ui/editor/useSize";
import { SampleBadge } from "@/ui/SampleBadge";

type Tab = "overview" | "profile" | "contact" | "legal";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "profile", label: "Profile" },
  { id: "contact", label: "Contact" },
  { id: "legal", label: "Credits & legal" },
];

/**
 * About This Computer: the system's own information sheet, and the person it belongs to.
 * Every fact comes from content/profile.json or the running system; empty fields are not shown.
 */
export default function About({ layout }: AppProps) {
  const { profile, work, documents, tracks } = useCatalog();
  const info = useSystemInfo();
  const [tab, setTab] = useState<Tab>("overview");
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);
  const compact = layout === "compact";

  const specs: [string, string | undefined][] = [
    ["Registered to", profile.name],
    ["Disciplines", profile.disciplines.slice(0, 3).join(", ") + (profile.disciplines.length > 3 ? ", …" : "")],
    ["Based in", profile.location],
    ["Status", profile.availability],
    ["System", `${info.version} · ${info.build}`],
    ["Library", `${work.length} projects · ${documents.length} documents · ${tracks.length} tracks`],
    ["Applications", `${info.apps.length} installed`],
    ["Windows open", String(info.openWindows)],
  ];

  return (
    <div ref={rootRef} tabIndex={-1} className={`flex h-full min-h-0 bg-g1 outline-none ${compact ? "flex-col" : ""}`} data-testid="about" data-layout={layout}>
      <nav className={compact ? "flex shrink-0 gap-1 overflow-x-auto border-b border-line p-2" : "w-44 shrink-0 border-r border-line bg-g2 p-2"} aria-label="About sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={`flex h-7 shrink-0 items-center rounded-control px-2.5 text-left text-xs ${compact ? "" : "w-full"} ${tab === t.id ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <div className="selectable min-h-0 flex-1 overflow-y-auto p-6 max-md:p-4" data-testid={`about-${tab}`}>
        {profile.sample && (
          <p className="mb-4 flex items-center gap-2 text-2xs text-faint">
            <SampleBadge /> Profile drafted from the published portfolio copy, awaiting confirmation.
          </p>
        )}
        {tab === "overview" && (
          <>
            <div className="flex items-center gap-4">
              <span className="grid size-16 place-items-center rounded-[6px] bg-g3 text-accent">
                <Mark identity={info.identity} size={36} />
              </span>
              <div>
                <h2 className="text-xl text-fg">{info.name}</h2>
                <p className="meta text-2xs text-muted">{info.version}</p>
                <p className="text-xs text-faint">{info.tagline}</p>
              </div>
            </div>
            <dl className="mt-6 grid grid-cols-[8.5rem_1fr] gap-x-4 gap-y-2 border-t border-line pt-4 text-xs max-md:grid-cols-[6.5rem_1fr]">
              {specs
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-faint">{k}</dt>
                    <dd className="text-fg/90">{v}</dd>
                  </div>
                ))}
            </dl>
          </>
        )}
        {tab === "profile" && (
          <>
            <div className="flex items-end gap-4">
              {profile.portrait && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.portrait.src}
                  alt={profile.portrait.alt}
                  width={profile.portrait.width}
                  height={profile.portrait.height}
                  className="h-40 w-auto shrink-0 rounded-[4px] bg-g3 object-cover max-md:h-28"
                  data-testid="about-portrait"
                />
              )}
              <div>
                <h2 className="text-xl text-fg">{profile.name}</h2>
                {profile.location && <p className="mt-0.5 text-xs text-muted">{profile.location}</p>}
              </div>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-fg/90">
              {profile.background.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <Chips title="Disciplines" items={profile.disciplines} />
            <Chips title="Skills" items={profile.skills} />
            <Chips title="Software" items={profile.software} />
            {profile.experience.length > 0 && (
              <>
                <h3 className="meta mt-6 text-2xs text-faint">Experience</h3>
                <ul className="mt-2 space-y-1.5 text-xs">
                  {profile.experience.map((e, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="text-fg">{e.role}</span>
                      <span className="text-muted">{e.org}</span>
                      {e.years && <span className="meta ml-auto text-2xs text-faint">{e.years}</span>}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {!!profile.photos?.length && (
              <>
                <h3 className="meta mt-6 text-2xs text-faint">Photos</h3>
                <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2" data-testid="about-photos">
                  {profile.photos.map((m) => (
                    <li key={m.src}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.src} alt={m.alt} width={m.width} height={m.height} loading="lazy" className="aspect-[2/3] h-auto w-full rounded-[4px] bg-g3 object-cover" />
                    </li>
                  ))}
                </ul>
                {profile.photoCredit && <p className="mt-2 text-2xs text-faint">Photos: {profile.photoCredit}</p>}
              </>
            )}
          </>
        )}
        {tab === "contact" && (
          <>
            <h2 className="text-lg text-fg">Get in touch</h2>
            {profile.availability && <p className="mt-1 text-xs text-accent">{profile.availability}</p>}
            {profile.email && (
              <p className="mt-4 text-sm">
                <a className="text-fg underline-offset-2 hover:underline" href={`mailto:${profile.email}`}>{profile.email}</a>
              </p>
            )}
            <ul className="mt-4 space-y-2 text-sm">
              {profile.links.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-fg underline-offset-2 hover:text-accent hover:underline">
                    {l.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
            {!profile.links.length && !profile.email && <p className="mt-4 text-xs text-muted">Contact details are not published yet.</p>}
          </>
        )}
        {tab === "legal" && (
          <div className="space-y-4 text-xs leading-relaxed text-muted">
            <section>
              <h3 className="meta text-2xs text-faint">Built with</h3>
              <p className="mt-1">Next.js, React, TypeScript and Tailwind CSS. Type: Archivo and JetBrains Mono. Motion: the Web Animations API. Sound: Web Audio.</p>
            </section>
            <section>
              <h3 className="meta text-2xs text-faint">Interface simulations</h3>
              <ul className="mt-1 space-y-1">
                {info.apps
                  .filter((a) => a.simulates)
                  .map((a) => (
                    <li key={a.id}>
                      {a.name}: an interface simulation inspired by {a.simulates}. Not affiliated with or endorsed by Adobe.
                    </li>
                  ))}
              </ul>
              <p className="mt-2">All icons and artwork in this system are original. No Adobe artwork or assets are used.</p>
            </section>
            <section>
              <h3 className="meta text-2xs text-faint">Work</h3>
              <p className="mt-1">Project media belongs to its respective owners and is shown as portfolio work.</p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function Chips({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="meta mt-6 text-2xs text-faint">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {items.map((s) => (
          <li key={s} className="rounded-control border border-line-strong px-2 py-0.5 text-xs text-fg/90">
            {s}
          </li>
        ))}
      </ul>
    </>
  );
}
