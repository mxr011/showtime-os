"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import { useCatalog, useWindow, type AppProps } from "@/os/api";
import { workByCategory, findWork } from "@/lib/content/queries";
import type { ImageMedia, Work } from "@/lib/content/types";
import { Icon } from "@/ui/editor/icons";
import { NotAffiliated, Panel, ToolButton } from "@/ui/editor/Panel";
import { WorkInfo } from "@/ui/editor/WorkInfo";
import { useFocusOnMount, useSize } from "@/ui/editor/useSize";
import { SampleBadge } from "@/ui/SampleBadge";

type Tool = "select" | "hand" | "zoom";
type Board = { n: number; image: ImageMedia; name: string; x: number };
type Layer = { id: string; name: string };
type View = { scale: number; x: number; y: number };

const GAP = 160;

/**
 * Illustrator (simulation). A project's images are artboards on one pasteboard. SVG artboards are
 * drawn inline so their real top-level groups become layers (visibility, selection with bounds),
 * and Outline view (Ctrl/⌘ Y or the button) shows the paths without paint.
 */
export default function Illustrator({ windowId, docId, layout }: AppProps) {
  const catalog = useCatalog();
  const groups = useMemo(() => workByCategory(catalog, "illustrator"), [catalog]);
  const first = groups[0]?.items[0]?.slug;
  const [slug, setSlug] = useState<string | undefined>(docId && findWork(catalog, docId) ? docId : first);
  const work = slug ? findWork(catalog, slug) : undefined;
  const [tool, setTool] = useState<Tool>("select");
  const [outline, setOutline] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(rootRef);
  const { setTitle } = useWindow(windowId);

  useEffect(() => {
    setTitle(work ? `Illustrator · ${work.slug}.ai` : "Illustrator");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setTitle is a fresh closure each render
  }, [work?.slug]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT") return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
      setOutline((o) => !o);
      e.preventDefault();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = ({ v: "select", h: "hand", z: "zoom" } as Record<string, Tool>)[e.key.toLowerCase()];
    if (t) {
      setTool(t);
      e.preventDefault();
    }
  };

  if (!groups.length || !work) {
    return <div className="grid h-full place-items-center bg-g1 p-6 text-sm text-muted">No projects are placed in Illustrator yet.</div>;
  }

  const compact = layout === "compact";
  const files = (
    <ul className="absolute inset-0 overflow-y-auto py-1" aria-label="Files">
      {groups.map((g) => (
        <li key={g.category}>
          <p className="meta px-2 pt-1.5 pb-1 text-2xs text-faint">{g.category}</p>
          <ul>
            {g.items.map((w: Work) => (
              <li key={w.slug}>
                <button
                  onClick={() => setSlug(w.slug)}
                  aria-current={w.slug === slug ? "true" : undefined}
                  className={`flex h-7 w-full items-center gap-2 px-2 text-left text-xs ${w.slug === slug ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
                >
                  <span className="grid h-4 w-3.5 place-items-center rounded-[1px] bg-[#d9934a] text-[0.45rem] font-bold text-black">Ai</span>
                  <span className="truncate">{w.title}</span>
                  {w.sample && <SampleBadge />}
                </button>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={`flex h-full min-h-0 flex-col gap-1 bg-g0 p-1 outline-none ${compact ? "overflow-y-auto" : ""}`}
      data-testid="illustrator"
      data-layout={layout}
      data-outline={outline ? "true" : "false"}
    >
      <div className="flex h-8 shrink-0 items-center gap-2 rounded-[3px] bg-g2 px-2 text-xs text-muted">
        <span className="meta text-2xs text-faint">{tool === "select" ? "Selection" : tool === "hand" ? "Hand" : "Zoom"}</span>
        <span className="h-4 w-px bg-line-strong" />
        <button
          className={`rounded-control px-2 py-0.5 ${outline ? "bg-g5 text-fg" : "hover:bg-g4"}`}
          aria-pressed={outline}
          onClick={() => setOutline((o) => !o)}
          title="Outline view (Ctrl/⌘ Y)"
        >
          Outline
        </button>
        <span className="flex-1" />
        {work.sample && <SampleBadge />}
      </div>
      <div className={`flex min-h-0 flex-1 gap-1 ${compact ? "flex-col" : ""}`}>
        {!compact && (
          <div className="flex w-9 shrink-0 flex-col items-center gap-0.5 rounded-[3px] bg-g2 py-1" role="toolbar" aria-label="Tools" aria-orientation="vertical">
            <ToolButton label="Selection tool (V)" pressed={tool === "select"} onClick={() => setTool("select")}><Icon.select /></ToolButton>
            <ToolButton label="Pen (not available in this simulation)" disabled><Icon.pen /></ToolButton>
            <ToolButton label="Type (not available in this simulation)" disabled><Icon.type /></ToolButton>
            <ToolButton label="Hand tool (H)" pressed={tool === "hand"} onClick={() => setTool("hand")}><Icon.hand /></ToolButton>
            <ToolButton label="Zoom tool (Z, Alt-click to zoom out)" pressed={tool === "zoom"} onClick={() => setTool("zoom")}><Icon.zoom /></ToolButton>
          </div>
        )}
        <Artboards key={work.slug} work={work} tool={compact ? "hand" : tool} outline={outline} compact={compact} files={files} />
      </div>
      <div className="flex h-5 shrink-0 items-center px-1.5"><NotAffiliated product="Adobe Illustrator" /></div>
    </div>
  );
}

function Artboards({ work, tool, outline, compact, files }: { work: Work; tool: Tool; outline: boolean; compact: boolean; files: React.ReactNode }) {
  const boards: Board[] = useMemo(() => layoutBoards(work), [work]);
  const total = { w: boards.reduce((a, b) => a + b.image.width, 0) + GAP * Math.max(0, boards.length - 1), h: Math.max(...boards.map((b) => b.image.height), 1) };
  const [active, setActive] = useState(1);
  const [layers, setLayers] = useState<Record<number, Layer[]>>({});
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [selBox, setSelBox] = useState<{ n: number; x: number; y: number; w: number; h: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLSpanElement>(null);
  const { w, h } = useSize(wrapRef);
  const view = useRef<View>({ scale: 0, x: 0, y: 0 });

  const apply = useCallback(() => {
    const v = view.current;
    if (paperRef.current) paperRef.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
    if (zoomRef.current) zoomRef.current.textContent = `${(v.scale * 100).toFixed(0)}%`;
    wrapRef.current?.setAttribute("data-zoom", v.scale.toFixed(4));
  }, []);

  const fitBoard = useCallback(
    (n: number) => {
      const b = boards.find((x) => x.n === n);
      if (!b || !w || !h) return;
      const s = Math.min((w - 64) / b.image.width, (h - 64) / b.image.height, 1);
      view.current = { scale: s, x: (w - b.image.width * s) / 2 - b.x * s, y: (h - b.image.height * s) / 2 };
      apply();
      setActive(n);
    },
    [boards, w, h, apply],
  );
  const fitAll = useCallback(() => {
    if (!w || !h) return;
    const s = Math.min((w - 64) / total.w, (h - 64) / total.h, 1);
    view.current = { scale: s, x: (w - total.w * s) / 2, y: (h - total.h * s) / 2 };
    apply();
  }, [w, h, total.w, total.h, apply]);

  useEffect(() => {
    if (view.current.scale === 0 && w && h) fitAll();
  }, [w, h, fitAll]);

  const onLayers = useCallback((n: number, ls: Layer[]) => setLayers((x) => (x[n] ? x : { ...x, [n]: ls })), []);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomAt = (px: number, py: number, next: number) => {
    const v = view.current;
    const k = next / v.scale;
    view.current = { scale: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    apply();
  };

  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const p = local(e);
    if (tool === "zoom") return zoomAt(p.x, p.y, Math.min(8, Math.max(0.05, view.current.scale * (e.altKey ? 1 / 1.5 : 1.5))));
    if (tool === "select") {
      const g = (e.target as Element).closest("[data-ai-layer]");
      const board = (e.target as Element).closest("[data-board]");
      if (board) setActive(Number(board.getAttribute("data-board")));
      if (g instanceof SVGGraphicsElement && board) {
        const id = g.getAttribute("data-ai-layer")!;
        const bb = g.getBBox();
        setSelected(id);
        setSelBox({ n: Number(board.getAttribute("data-board")), x: bb.x, y: bb.y, w: bb.width, h: bb.height });
      } else {
        setSelected(null);
        setSelBox(null);
      }
      return;
    }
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
  const onWheel = (e: React.WheelEvent) => {
    const p = local(e);
    if (e.altKey || e.ctrlKey) zoomAt(p.x, p.y, Math.min(8, Math.max(0.05, view.current.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
    else {
      view.current = { ...view.current, x: view.current.x - e.deltaX, y: view.current.y - e.deltaY };
      apply();
    }
  };

  const toggle = (id: string) =>
    setHidden((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const cursor = tool === "hand" ? "cursor-grab" : tool === "zoom" ? "cursor-zoom-in" : "cursor-default";
  const boardLayers = layers[active] ?? [];

  const canvas = (
    <div className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[3px] ${compact ? "h-[50svh] flex-none" : ""}`}>
      <div ref={wrapRef} className={`relative min-h-0 flex-1 touch-none overflow-hidden bg-[#2a2a2d] ${cursor}`} onPointerDown={onPointerDown} onWheel={onWheel} data-testid="ai-canvas">
        <div ref={paperRef} className="absolute top-0 left-0 origin-top-left" style={{ width: total.w, height: total.h }}>
          {boards.map((b) => (
            <div key={b.n} className="absolute top-0" style={{ left: b.x, width: b.image.width, height: b.image.height }} data-board={b.n}>
              <span className="meta absolute -top-7 left-0 text-[20px] whitespace-nowrap text-[#a1a1a6]">
                {String(b.n).padStart(2, "0")} – {b.name}
              </span>
              <div className={`absolute inset-0 bg-white ${b.n === active ? "outline-2 outline-[#5b8fd9]" : ""}`}>
                <ArtboardContent board={b} outline={outline} hidden={hidden} selected={selected} onLayers={onLayers} />
                {selBox && selBox.n === b.n && (
                  <div
                    className="pointer-events-none absolute border-2 border-[#5b8fd9]"
                    style={{ left: selBox.x, top: selBox.y, width: selBox.w, height: selBox.h }}
                    data-testid="ai-selection"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex h-6 shrink-0 items-center gap-3 border-t border-line bg-g2 px-2 text-2xs text-muted">
        <span ref={zoomRef} className="meta w-12" data-testid="ai-zoom">–</span>
        <span className="meta text-faint">Artboard {active} of {boards.length}</span>
        <span className="flex-1" />
        <button className="rounded-control px-1.5 hover:bg-g4 hover:text-fg" onClick={() => fitBoard(active)}>Fit artboard</button>
        <button className="rounded-control px-1.5 hover:bg-g4 hover:text-fg" onClick={fitAll}>Fit all</button>
      </div>
    </div>
  );

  const side = (
    <div className={`flex shrink-0 flex-col gap-1 ${compact ? "" : "w-72"}`}>
      <Panel tabs={["Artboards"]} className={compact ? "h-40" : "h-40 shrink-0"}>
        <ul className="absolute inset-0 overflow-y-auto py-1" aria-label="Artboards" data-testid="ai-artboards">
          {boards.map((b) => (
            <li key={b.n}>
              <button
                onClick={() => fitBoard(b.n)}
                aria-current={b.n === active ? "true" : undefined}
                className={`flex h-7 w-full items-center gap-2 px-2 text-left text-xs ${b.n === active ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
              >
                <span className="meta w-5 text-2xs text-faint">{b.n}</span>
                <span className="truncate">{b.name}</span>
                <span className="meta ml-auto text-2xs text-faint">{b.image.width}×{b.image.height}</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel tabs={["Layers"]} className={compact ? "h-56" : "h-56 shrink-0"}>
        <ul className="absolute inset-0 overflow-y-auto" role="listbox" aria-label="Layers" data-testid="ai-layers">
          {boardLayers.map((l) => {
            const key = `${active}:${l.id}`;
            const off = hidden.has(key);
            return (
              <li
                key={key}
                role="option"
                aria-selected={selected === key}
                onClick={() => setSelected(key)}
                className={`flex h-8 items-center gap-2 border-b border-line px-2 text-xs ${selected === key ? "bg-select text-fg" : "text-muted hover:bg-g3"}`}
                data-layer={l.name}
              >
                <button
                  aria-label={`${off ? "Show" : "Hide"} ${l.name}`}
                  aria-pressed={!off}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(key);
                  }}
                  className={off ? "text-g6" : "text-muted hover:text-fg"}
                >
                  <Icon.eye />
                </button>
                <span className="h-3 w-1 rounded-[1px] bg-[#5b8fd9]" />
                <span className="truncate">{l.name}</span>
              </li>
            );
          })}
          {!boardLayers.length && <li className="p-3 text-2xs text-faint">Placed image (no layers)</li>}
        </ul>
      </Panel>
      <Panel tabs={["Files"]} className={compact ? "h-72" : "min-h-0 flex-1"}>
        {files}
      </Panel>
      <Panel tabs={["Info"]} className={compact ? "h-72" : "hidden"}>
        <WorkInfo work={work} />
      </Panel>
    </div>
  );

  return (
    <>
      {canvas}
      {side}
    </>
  );
}

function layoutBoards(work: Work): Board[] {
  const images = work.media.filter((m): m is ImageMedia => m.type === "image");
  const out: Board[] = [];
  for (const [i, image] of images.entries()) {
    const x = i === 0 ? 0 : out[i - 1].x + out[i - 1].image.width + GAP;
    out.push({ n: i + 1, image, name: image.caption ?? `Artboard ${i + 1}`, x });
  }
  return out;
}

/** One artboard: inline SVG (sanitised) when possible, so its groups are real layers; otherwise the image. */
function ArtboardContent({
  board,
  outline,
  hidden,
  selected,
  onLayers,
}: {
  board: Board;
  outline: boolean;
  hidden: Set<string>;
  selected: string | null;
  onLayers: (n: number, ls: Layer[]) => void;
}) {
  const [markup, setMarkup] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const isSvg = board.image.src.toLowerCase().split("?")[0].endsWith(".svg");

  useEffect(() => {
    if (!isSvg) return;
    let live = true;
    fetch(board.image.src)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((text) => {
        if (!live) return;
        const doc = new DOMParser().parseFromString(text, "image/svg+xml");
        const svg = doc.documentElement;
        if (svg.nodeName !== "svg") return;
        svg.querySelectorAll("script, foreignObject, iframe").forEach((n) => n.remove());
        svg.querySelectorAll("*").forEach((n) => {
          for (const a of [...n.attributes]) if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) n.removeAttribute(a.name);
        });
        const ls: Layer[] = [];
        [...svg.children].forEach((c, i) => {
          if (c.nodeName !== "g") return;
          const id = c.getAttribute("id") || `Layer ${i + 1}`;
          c.setAttribute("data-ai-layer", `${board.n}:${id}`);
          ls.push({ id, name: id });
        });
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        setMarkup(new XMLSerializer().serializeToString(svg));
        onLayers(board.n, ls.reverse());
      })
      .catch(() => live && setMarkup(null));
    return () => {
      live = false;
    };
  }, [board, isSvg, onLayers]);

  // visibility + selection applied to the live SVG
  useEffect(() => {
    hostRef.current?.querySelectorAll("[data-ai-layer]").forEach((g) => {
      const key = g.getAttribute("data-ai-layer")!;
      (g as SVGGElement).style.display = hidden.has(key) ? "none" : "";
    });
  }, [hidden, markup, selected]);

  if (!isSvg || !markup) {
    // eslint-disable-next-line @next/next/no-img-element -- placed artwork at artboard size
    return <img src={board.image.src} alt={board.image.alt} className={`absolute inset-0 h-full w-full ${outline ? "opacity-30 grayscale" : ""}`} draggable={false} />;
  }
  return (
    <div
      ref={hostRef}
      className={`absolute inset-0 ${outline ? "ai-outline" : ""}`}
      role="img"
      aria-label={board.image.alt}
      // sanitised above: scripts, foreign content and event handlers are removed; source is this repo's content
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
