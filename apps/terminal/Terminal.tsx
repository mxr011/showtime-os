"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { openApp, playSound, trashFiles, useArchive, useCatalog, useSearchIndex, useSystemInfo, useWindow, type AppProps } from "@/os/api";
import { complete, displayPath, run, type Line, type ShellContext } from "@/lib/terminal/shell";
import { useFocusOnMount } from "@/ui/editor/useSize";

type Entry = { id: number; prompt?: string; cmd?: string; lines: Line[] };

const TONE: Record<NonNullable<Line["tone"]>, string> = { muted: "text-muted", accent: "text-accent", error: "text-[#ff8a7a]", dir: "text-[#9fc3ff]" };
const MAX_ENTRIES = 300;

/**
 * Terminal: a small shell over the same file system Files shows (lib/terminal/shell.ts).
 * Tab completes, Up/Down walk history, Ctrl+L clears, Ctrl+C cancels the line.
 * Clicking anywhere focuses the prompt unless text is being selected.
 */
export default function Terminal({ windowId, layout }: AppProps) {
  const catalog = useCatalog();
  const root = useArchive();
  const index = useSearchIndex();
  const info = useSystemInfo();
  const { close, setTitle } = useWindow(windowId);
  const [cwd, setCwd] = useState("computer");
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [hi, setHi] = useState(-1);
  const seq = useRef(1);
  const [entries, setEntries] = useState<Entry[]>(() => [
    {
      id: 0,
      lines: [
        { text: `${info.name} ${info.version} · ${info.build}`, tone: "accent" },
        { text: "Type help to see what this terminal can do, or ls to look around.", tone: "muted" },
      ],
    },
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusOnMount(inputRef);

  const ctx: ShellContext = useMemo(
    () => ({
      root,
      catalog,
      index,
      apps: info.apps.filter((a) => a.id !== "test-pattern").map((a) => ({ id: a.id, name: a.name, description: "" })),
      system: { name: info.name, version: info.version, build: info.build },
      now: new Date(0),
    }),
    [root, catalog, index, info.apps, info.name, info.version, info.build],
  );

  const user = catalog.profile.name.split(" ")[0].toLowerCase() || "guest";
  const prompt = `${user}@${info.name.toLowerCase()} ${displayPath(cwd)} %`;

  const [shown, setShown] = useState("");
  if (shown !== cwd) {
    setShown(cwd);
    setTitle(`Terminal · ${displayPath(cwd)}`);
  }

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries]);

  const push = (e: Omit<Entry, "id">) => setEntries((xs) => [...xs, { ...e, id: seq.current++ }].slice(-MAX_ENTRIES));

  const submit = () => {
    const line = input;
    setInput("");
    setHi(-1);
    if (line.trim()) setHistory((h) => (h[h.length - 1] === line ? h : [...h, line].slice(-100)));
    if (line.trim() === "history") return push({ prompt, cmd: line, lines: history.map((h, i) => ({ text: `${String(i + 1).padStart(4)}  ${h}` })) });
    const r = run(line, cwd, { ...ctx, now: new Date() });
    if (r.action?.type === "clear") return setEntries([]);
    if (r.action?.type === "exit") return close();
    push({ prompt, cmd: line, lines: r.out });
    if (r.out.some((l) => l.tone === "error")) playSound("refuse");
    setCwd(r.cwd);
    if (r.action?.type === "open") openApp(r.action.appId, { docId: r.action.docId });
    if (r.action?.type === "trash") trashFiles(r.action.ids);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    } else if (e.key === "Tab") {
      e.preventDefault();
      const c = complete(input, cwd, ctx);
      setInput(c.line);
      if (c.options.length > 1) push({ prompt, cmd: input, lines: [{ text: c.options.join("   "), tone: "muted" }] });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      const n = hi < 0 ? history.length - 1 : Math.max(0, hi - 1);
      setHi(n);
      setInput(history[n]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (hi < 0) return;
      const n = hi + 1;
      if (n >= history.length) {
        setHi(-1);
        setInput("");
      } else {
        setHi(n);
        setInput(history[n]);
      }
    } else if (e.ctrlKey && e.code === "KeyL") {
      e.preventDefault();
      setEntries([]);
    } else if (e.ctrlKey && e.code === "KeyC" && !window.getSelection()?.toString()) {
      e.preventDefault();
      push({ prompt, cmd: `${input}^C`, lines: [] });
      setInput("");
    }
  };

  return (
    <div
      ref={rootRef}
      className="flex h-full min-h-0 flex-col bg-[#0c0c0d] font-mono text-[0.9375rem] leading-[1.55] text-fg"
      onMouseUp={() => !window.getSelection()?.toString() && inputRef.current?.focus()}
      data-testid="terminal"
      data-cwd={cwd}
      data-layout={layout}
    >
      <div ref={scrollRef} className="selectable min-h-0 flex-1 overflow-y-auto px-3 py-2" role="log" aria-live="polite" aria-label="Terminal output" data-testid="terminal-output">
        {entries.map((e) => (
          <div key={e.id}>
            {e.cmd !== undefined && (
              <p className="whitespace-pre-wrap break-all">
                <span className="text-accent">{e.prompt}</span> {e.cmd}
              </p>
            )}
            {e.lines.map((l, i) => (
              <p key={i} className={`min-h-[1.55em] whitespace-pre-wrap break-words ${l.tone ? TONE[l.tone] : ""}`}>
                {l.text}
              </p>
            ))}
          </div>
        ))}
        <label className="flex items-baseline gap-2">
          <span className="shrink-0 text-accent">{prompt}</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 bg-transparent text-fg caret-accent outline-none"
            aria-label="Command"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="send"
            data-testid="terminal-input"
            data-bare
          />
        </label>
      </div>
    </div>
  );
}
