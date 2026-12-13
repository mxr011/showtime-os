"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import { useCatalog, useWindow, type AppProps } from "@/os/api";
import { Icon } from "@/ui/editor/icons";
import { NotAffiliated, Panel, ToolButton } from "@/ui/editor/Panel";
import { WorkInfo } from "@/ui/editor/WorkInfo";
import { useFocusOnMount, useSize } from "@/ui/editor/useSize";
import { SampleBadge } from "@/ui/SampleBadge";
import { fitScale, photoshopDocs, zoomStep, type PsDoc, type PsLayer } from "./doc";

type Tool = "move" | "hand" | "zoom" | "eyedropper";
type View = { scale: number; x: number; y: number };
type DocState = { hidden: number[]; opacity: Record<number, number>; selected: number };

/**
 * Photoshop (simulation). Documents are projects' still images as layers. Working tools:
 * Hand (pan), Zoom (click, Alt-click out), Eyedropper (samples the real pixel), layer
 * visibility and opacity. Painting tools are shown but not offered.
 */
export default function Photoshop({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const docs = useMemo(() => photoshopDocs(catalog), [catalog]);
  const [openSlugs, setOpenSlugs] = useState<string[]>(() => (docId && docs.some((d) => d.slug === docId) ? [docId] : []));
  const [active, setActive] = useState<string | null>(openSlugs[0] ?? null);
  const [states, setStates] = useState<Record<string, DocState>>({});
  const [tool, setTool] = useState<Tool>("hand");
  const [sample, setSample] = useState<{ hex: string; rgb: [number, number, number] } | null>(null);
  const doc = docs.find((d) => d.slug === active) ?? null;
  const { setTitle } = useWindow(windowId);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);

  useEffect(() => {
    setTitle(doc ? `Photoshop · ${doc.file}` : "Photoshop");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [doc?.file]);

  const st: DocState = (doc && states[doc.slug]) || { hidden: [], opacity: {}, selected: doc?.layers[0]?.id ?? 1 };
  const update = (patch: Partial<DocState>) => doc && setStates((s) => ({ ...s, [doc.slug]: { ...st, ...patch } }));

  const openDoc = (slug: string) => {
    setOpenSlugs((o) => (o.includes(slug) ? o : [...o, slug]));
    setActive(slug);
  };
  const closeDoc = (slug: string) => {
    const rest = openSlugs.filter((s) => s !== slug);
    setOpenSlugs(rest);
    if (active === slug) setActive(rest[rest.length - 1] ?? null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || e.altKey || e.metaKey || e.ctrlKey) return;
    const map: Record<string, Tool> = { v: "move", h: "hand", z: "zoom", i: "eyedropper" };
    const t = map[e.key.toLowerCase()];
    if (t) {
      setTool(t);
      e.preventDefault();
    }
  };

  const tools = (
    <div className="flex w-9 shrink-0 flex-col items-center gap-0.5 rounded-[3px] bg-g2 py-1" role="toolbar" aria-label="Tools" aria-orientation="vertical">
      <ToolButton label="Move tool (V)" pressed={tool === "move"} onClick={() => setTool("move")}><Icon.select /></ToolButton>
      <ToolButton label="Rectangular Marquee (not available in this simulation)" disabled><Icon.marquee /></ToolButton>
      <ToolButton label="Eyedropper tool (I)" pressed={tool === "eyedropper"} onClick={() => setTool("eyedropper")}><Icon.eyedropper /></ToolButton>
      <ToolButton label="Brush (not available in this simulation)" disabled><Icon.brush /></ToolButton>
      <ToolButton label="Type (not available in this simulation)" disabled><Icon.type /></ToolButton>
      <ToolButton label="Hand tool (H)" pressed={tool === "hand"} onClick={() => setTool("hand")}><Icon.hand /></ToolButton>
      <ToolButton label="Zoom tool (Z, Alt-click to zoom out)" pressed={tool === "zoom"} onClick={() => setTool("zoom")}><Icon.zoom /></ToolButton>
      <div className="relative mt-2 size-7" aria-label={sample ? `Foreground colour ${sample.hex}` : "Foreground colour"} role="img">
        <span className="absolute top-0 left-0 size-4 border border-white/60" style={{ background: sample?.hex ?? "#000" }} />
        <span className="absolute right-0 bottom-0 size-4 border border-white/30 bg-white" />
      </div>
    </div>
  );

  const layersPanel = doc && (
    <LayersPanel
      doc={doc}
      state={st}
      onSelect={(id) => update({ selected: id })}
      onToggle={(id) => update({ hidden: st.hidden.includes(id) ? st.hidden.filter((h) => h !== id) : [...st.hidden, id] })}
      onOpacity={(id, v) => update({ opacity: { ...st.opacity, [id]: v } })}
    />
  );

  const infoPanel = (
    <div className="absolute inset-0 flex flex-col">
      <div className="grid shrink-0 grid-cols-2 gap-2 border-b border-line p-2.5 text-xs" data-testid="ps-sample">
        <div>
          <p className="meta text-2xs text-faint">RGB</p>
          <p className="meta text-muted">{sample ? sample.rgb.join(", ") : "–, –, –"}</p>
        </div>
        <div>
          <p className="meta text-2xs text-faint">Hex</p>
          <p className="meta flex items-center gap-1.5 text-muted">
            {sample && <span className="size-3 rounded-[1px] border border-white/30" style={{ background: sample.hex }} />}
            {sample?.hex ?? "–"}
          </p>
        </div>
      </div>
      <div className="relative min-h-0 flex-1">{doc ? <WorkInfo work={doc.work} /> : <p className="p-3 text-xs text-faint">No document open</p>}</div>
    </div>
  );

  const workspace = doc ? (
    <Canvas key={doc.slug} doc={doc} state={st} tool={tool} onSample={setSample} />
  ) : (
    <Home docs={docs} onOpen={openDoc} />
  );

  const tabs = openSlugs.length > 0 && (
    <div className="flex h-7 shrink-0 items-end gap-px overflow-x-auto bg-g1" role="tablist" aria-label="Open documents">
      {openSlugs.map((s) => {
        const d = docs.find((x) => x.slug === s)!;
        return (
          <div key={s} role="tab" aria-selected={s === active} className={`flex h-6 shrink-0 items-center gap-1 rounded-t-[3px] pr-1 pl-2.5 text-xs ${s === active ? "bg-g3 text-fg" : "bg-g2 text-faint hover:text-muted"}`}>
            <button onClick={() => setActive(s)} className="max-w-56 truncate">
              {d.file}
            </button>
            <button aria-label={`Close ${d.file}`} onClick={() => closeDoc(s)} className="grid size-4 place-items-center rounded-[2px] text-faint hover:bg-g5 hover:text-fg">
              ×
            </button>
          </div>
        );
      })}
      <button className="mb-0.5 ml-1 h-5 rounded-control px-2 text-2xs text-faint hover:bg-g3 hover:text-muted" onClick={() => setActive(null)}>
        Home
      </button>
    </div>
  );

  if (layout === "compact") {
    return (
      <div className="flex h-full flex-col gap-1 overflow-y-auto bg-g0 p-1" ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown} data-testid="photoshop" data-layout="compact">
        {tabs}
        <div className="relative h-[50svh] shrink-0 overflow-hidden rounded-[3px] bg-g1">{workspace}</div>
        {doc && <Panel tabs={["Layers"]} className="h-56 shrink-0">{layersPanel}</Panel>}
        <Panel tabs={["Info"]} className="h-80 shrink-0">{infoPanel}</Panel>
        <div className="px-2 py-1"><NotAffiliated product="Adobe Photoshop" /></div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-1 bg-g0 p-1 outline-none" ref={rootRef} onKeyDown={onKeyDown} tabIndex={-1} data-testid="photoshop" data-layout="desktop" data-doc={doc?.slug ?? ""}>
      <div className="flex h-8 shrink-0 items-center gap-3 rounded-[3px] bg-g2 px-2 text-xs text-muted" aria-label="Tool options">
        <span className="meta text-2xs text-faint">{TOOL_NAMES[tool]}</span>
        <span className="h-4 w-px bg-line-strong" />
        <span>{TOOL_HINTS[tool]}</span>
        <span className="flex-1" />
        {doc?.work.sample && <SampleBadge />}
      </div>
      <div className="flex min-h-0 flex-1 gap-1">
        {tools}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[3px] bg-g1">
          {tabs}
          <div className="relative min-h-0 flex-1">{workspace}</div>
        </div>
        <div className="flex w-72 shrink-0 flex-col gap-1">
          <Panel tabs={["Info", "Properties"]} className="flex-1" label="Info">{infoPanel}</Panel>
          <Panel tabs={["Layers", "Channels", "Paths"]} className="h-[46%] shrink-0" label="Layers">
            {layersPanel ?? <p className="p-3 text-xs text-faint">No document open</p>}
          </Panel>
        </div>
      </div>
      <div className="flex h-5 items-center px-1.5"><NotAffiliated product="Adobe Photoshop" /></div>
    </div>
  );
}

const TOOL_NAMES: Record<Tool, string> = { move: "Move", hand: "Hand", zoom: "Zoom", eyedropper: "Eyedropper" };
const TOOL_HINTS: Record<Tool, string> = {
  move: "Select layers in the Layers panel",
  hand: "Drag to pan · Scroll to pan · Alt + scroll to zoom",
  zoom: "Click to zoom in · Alt-click to zoom out",
  eyedropper: "Click the image to sample a colour",
};

/* ------------------------------------------------------------------ home */

function Home({ docs, onOpen }: { docs: PsDoc[]; onOpen: (s: string) => void }) {
  const groups = [...new Set(docs.map((d) => d.group))];
  return (
    <div className="absolute inset-0 overflow-y-auto p-5" data-testid="ps-home">
      <h2 className="text-lg text-fg">Recent</h2>
      {groups.map((g) => (
        <section key={g} className="mt-4">
          <h3 className="meta text-2xs text-faint">{g}</h3>
          <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
            {docs
              .filter((d) => d.group === g)
              .map((d) => (
                <li key={d.slug}>
                  <button className="group w-full text-left" onClick={() => onOpen(d.slug)} data-testid={`ps-open-${d.slug}`}>
                    <span className="block aspect-[4/3] overflow-hidden rounded-[3px] bg-g3 ring-accent group-hover:ring-1 group-focus-visible:ring-1">
                      {/* eslint-disable-next-line @next/next/no-img-element -- document thumbnail */}
                      <img src={d.layers[d.layers.length - 1].image.src} alt="" className="h-full w-full object-cover" loading="lazy" />
                    </span>
                    <span className="mt-1.5 flex items-center gap-1.5">
                      <span className="truncate text-xs text-fg">{d.file}</span>
                      {d.work.sample && <SampleBadge />}
                    </span>
                    <span className="meta text-2xs text-faint">{d.width}×{d.height} · {d.layers.length} layer{d.layers.length > 1 ? "s" : ""}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- canvas */

function Canvas({ doc, state, tool, onSample }: { doc: PsDoc; state: DocState; tool: Tool; onSample: (s: { hex: string; rgb: [number, number, number] }) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const zoomLabel = useRef<HTMLSpanElement>(null);
  const { w, h } = useSize(wrapRef);
  const view = useRef<View>({ scale: 0, x: 0, y: 0 });

  const apply = useCallback(() => {
    const v = view.current;
    if (docRef.current) docRef.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
    if (zoomLabel.current) zoomLabel.current.textContent = `${(v.scale * 100).toFixed(v.scale < 0.1 ? 1 : 0)}%`;
    wrapRef.current?.setAttribute("data-zoom", v.scale.toFixed(4));
  }, []);

  const fit = useCallback(() => {
    if (!w || !h) return;
    const s = fitScale(doc.width, doc.height, w, h);
    view.current = { scale: s, x: (w - doc.width * s) / 2, y: (h - doc.height * s) / 2 };
    apply();
  }, [w, h, doc.width, doc.height, apply]);

  useEffect(() => {
    if (view.current.scale === 0) fit();
  }, [fit]);

  const zoomAt = (px: number, py: number, next: number) => {
    const v = view.current;
    const k = next / v.scale;
    view.current = { scale: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    apply();
  };

  const local = (e: { clientX: number; clientY: number }) => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const sampleAt = (px: number, py: number) => {
    const v = view.current;
    const dx = (px - v.x) / v.scale;
    const dy = (py - v.y) / v.scale;
    if (dx < 0 || dy < 0 || dx >= doc.width || dy >= doc.height) return;
    const top = doc.layers.find((l) => !state.hidden.includes(l.id));
    if (!top) return;
    sampleImage(top, dx / doc.width, dy / doc.height).then((rgb) => rgb && onSample({ rgb, hex: `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase() }));
  };

  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const p = local(e);
    if (tool === "zoom") return zoomAt(p.x, p.y, zoomStep(view.current.scale, e.altKey ? -1 : 1));
    if (tool === "eyedropper") return sampleAt(p.x, p.y);
    if (tool !== "hand") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const start = { ...view.current };
    const x0 = e.clientX;
    const y0 = e.clientY;
    const move = (ev: PointerEvent) => {
      view.current = { ...start, x: start.x + ev.clientX - x0, y: start.y + ev.clientY - y0 };
      apply();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const p = local(e);
    if (e.altKey || e.ctrlKey) {
      const v = view.current.scale;
      zoomAt(p.x, p.y, Math.min(4, Math.max(0.05, v * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
    } else {
      view.current = { ...view.current, x: view.current.x - e.deltaX, y: view.current.y - e.deltaY };
      apply();
    }
  };

  const cursor = tool === "hand" ? "cursor-grab" : tool === "zoom" ? "cursor-zoom-in" : tool === "eyedropper" ? "cursor-crosshair" : "cursor-default";
  return (
    <div className="absolute inset-0 flex flex-col">
      <div ref={wrapRef} className={`relative min-h-0 flex-1 touch-none overflow-hidden bg-[#262628] ${cursor}`} onPointerDown={onPointerDown} onWheel={onWheel} data-testid="ps-canvas">
        <div
          ref={docRef}
          className="absolute top-0 left-0 origin-top-left shadow-[0_0_0_1px_rgb(0_0_0/0.6),0_8px_24px_rgb(0_0_0/0.4)]"
          style={{ width: doc.width, height: doc.height, background: "repeating-conic-gradient(#cfcfcf 0 25%, #fff 0 50%) 0 0 / 24px 24px" }}
        >
          {[...doc.layers].reverse().map((l) => (
            // eslint-disable-next-line @next/next/no-img-element -- layer pixels at document size
            <img
              key={l.id}
              src={l.image.src}
              alt={l.image.alt}
              draggable={false}
              className="absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2"
              style={{ width: l.image.width, height: l.image.height, opacity: state.hidden.includes(l.id) ? 0 : state.opacity[l.id] ?? 1 }}
              data-layer={l.name}
            />
          ))}
        </div>
      </div>
      <div className="flex h-6 shrink-0 items-center gap-3 border-t border-line bg-g2 px-2 text-2xs text-muted">
        <span ref={zoomLabel} className="meta w-12" data-testid="ps-zoom">–</span>
        <span className="meta text-faint">{doc.width} px × {doc.height} px (72 ppi)</span>
        <span className="flex-1" />
        <button className="rounded-control px-1.5 hover:bg-g4 hover:text-fg" onClick={fit}>Fit on screen</button>
        <button className="rounded-control px-1.5 hover:bg-g4 hover:text-fg" onClick={() => zoomAt(w / 2, h / 2, 1)}>100%</button>
      </div>
    </div>
  );
}

const pixelCache = new Map<string, Promise<ImageData | null>>();

/** Sample a layer's real pixel at a relative position (0..1). */
function sampleImage(layer: PsLayer, rx: number, ry: number): Promise<[number, number, number] | null> {
  let p = pixelCache.get(layer.image.src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true });
        if (!g) return resolve(null);
        g.drawImage(img, 0, 0);
        try {
          resolve(g.getImageData(0, 0, c.width, c.height));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = layer.image.src;
    });
    pixelCache.set(layer.image.src, p);
  }
  return p.then((data) => {
    if (!data) return null;
    const x = Math.min(data.width - 1, Math.floor(rx * data.width));
    const y = Math.min(data.height - 1, Math.floor(ry * data.height));
    const i = (y * data.width + x) * 4;
    return [data.data[i], data.data[i + 1], data.data[i + 2]];
  });
}

/* ---------------------------------------------------------------- layers */

function LayersPanel({
  doc,
  state,
  onSelect,
  onToggle,
  onOpacity,
}: {
  doc: PsDoc;
  state: DocState;
  onSelect: (id: number) => void;
  onToggle: (id: number) => void;
  onOpacity: (id: number, v: number) => void;
}) {
  const sel = doc.layers.find((l) => l.id === state.selected) ?? doc.layers[0];
  const opacity = Math.round((state.opacity[sel.id] ?? 1) * 100);
  return (
    <div className="absolute inset-0 flex flex-col" data-testid="ps-layers">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line px-2 text-xs text-muted">
        <span className="rounded-input bg-g3 px-1.5 py-0.5 text-2xs">Normal</span>
        <span className="flex-1" />
        <label className="flex items-center gap-1.5">
          <span className="text-2xs text-faint">Opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            value={opacity}
            onChange={(e) => onOpacity(sel.id, Number(e.target.value) / 100)}
            aria-label={`Opacity of ${sel.name}`}
            className="h-1 w-20 accent-[var(--os-accent)]"
          />
          <span className="meta w-8 text-right text-2xs">{opacity}%</span>
        </label>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto" role="listbox" aria-label="Layers">
        {doc.layers.map((l) => {
          const hidden = state.hidden.includes(l.id);
          return (
            <li
              key={l.id}
              role="option"
              aria-selected={l.id === sel.id}
              onClick={() => onSelect(l.id)}
              className={`flex h-11 items-center gap-2 border-b border-line px-2 text-xs ${l.id === sel.id ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
              data-layer={l.name}
            >
              <button
                aria-label={`${hidden ? "Show" : "Hide"} ${l.name}`}
                aria-pressed={!hidden}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(l.id);
                }}
                className={hidden ? "text-g6" : "text-muted hover:text-fg"}
              >
                <Icon.eye />
              </button>
              <span className="h-8 w-12 shrink-0 overflow-hidden border border-black/50 bg-g3">
                {/* eslint-disable-next-line @next/next/no-img-element -- layer thumbnail */}
                <img src={l.image.src} alt="" className="h-full w-full object-cover" loading="lazy" />
              </span>
              <span className={`min-w-0 flex-1 truncate ${l.background ? "italic" : ""}`}>{l.name}</span>
              {l.background && <span className="text-faint"><Icon.lock /></span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
