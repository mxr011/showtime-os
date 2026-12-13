/**
 * Terminal: a tiny shell over the Creative Archive. Pure: takes a line and the current folder,
 * returns output lines, the new folder and at most one side effect for the app to perform.
 * Paths use the archive ids, so `/archive/commercial-work` is the Commercial Work folder.
 */
import { allFiles, fileName, findNode, type FsFile, type FsFolder, type FsNode } from "../content/archive.ts";
import { search, type SearchItem } from "../content/search.ts";
import type { Catalog } from "../content/types.ts";

export type Line = { text: string; tone?: "muted" | "accent" | "error" | "dir" };

export type ShellAction =
  | { type: "open"; appId: string; docId?: string }
  | { type: "clear" }
  | { type: "exit" }
  | { type: "trash"; ids: string[] };

export type ShellContext = {
  root: FsFolder;
  catalog: Catalog;
  index: readonly SearchItem[];
  system: { name: string; version: string; build: string };
  apps: readonly { id: string; name: string; description: string }[];
  now: Date;
};

export type ShellResult = { out: Line[]; cwd: string; action?: ShellAction };

export const COMMANDS: [string, string][] = [
  ["help", "list commands"],
  ["ls [path]", "list a folder"],
  ["cd <path>", "change folder (.. goes up, / is the top)"],
  ["pwd", "print the current folder"],
  ["tree [path]", "show a folder and everything in it"],
  ["open <name>", "open a file, folder or app"],
  ["cat <name>", "print a file's details"],
  ["find <words>", "search the computer"],
  ["rm <name>", "move a file to the Recycle Bin"],
  ["apps", "list installed applications"],
  ["whoami", "who this computer belongs to"],
  ["about", "system information"],
  ["date", "print the date and time"],
  ["echo <text>", "print text"],
  ["clear", "clear the screen (Ctrl+L)"],
  ["exit", "close this window"],
];

export const displayPath = (id: string) => (id === "computer" ? "/" : `/${id}`);

/** Split a command line, keeping "quoted words" together. */
export function tokenize(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

const seg = (n: FsNode) => n.id.split("/").pop()!;

function matchChild(folder: FsFolder, part: string): FsNode | undefined {
  const p = part.toLowerCase();
  return (
    folder.children.find((c) => seg(c).toLowerCase() === p) ??
    folder.children.find((c) => c.kind === "file" && fileName(c).toLowerCase() === p) ??
    folder.children.find((c) => c.name.toLowerCase() === p)
  );
}

/** Resolve a path (absolute or relative to cwd). */
export function resolve(root: FsFolder, cwd: string, path: string): FsNode | undefined {
  let node: FsNode | undefined = path.startsWith("/") ? root : findNode(root, cwd) ?? root;
  for (const part of path.split("/").filter(Boolean)) {
    if (!node || node.kind !== "folder") return undefined;
    if (part === ".") continue;
    if (part === "..") {
      const parentId: string = node.id.includes("/") ? node.id.slice(0, node.id.lastIndexOf("/")) : "computer";
      node = findNode(root, parentId) ?? root;
      continue;
    }
    node = matchChild(node, part);
  }
  return node;
}

function listing(f: FsFolder): Line[] {
  if (!f.children.length) return [{ text: "(empty)", tone: "muted" }];
  return f.children.map((c) => (c.kind === "folder" ? { text: `${seg(c)}/`, tone: "dir" as const } : { text: fileName(c) }));
}

function tree(f: FsFolder, prefix = ""): Line[] {
  return f.children.flatMap((c, i) => {
    const last = i === f.children.length - 1;
    const head = `${prefix}${last ? "└── " : "├── "}`;
    if (c.kind === "folder") return [{ text: `${head}${seg(c)}/`, tone: "dir" as const }, ...tree(c, `${prefix}${last ? "    " : "│   "}`)];
    return [{ text: `${head}${fileName(c)}` }];
  });
}

function details(file: FsFile, c: Catalog): Line[] {
  const { kind, slug } = file.ref;
  if (kind === "work") {
    const w = c.work.find((x) => x.slug === slug);
    if (!w) return [];
    return [
      { text: w.title, tone: "accent" },
      ...[w.client && `Client   ${w.client}`, `Year     ${w.year}`, `Role     ${w.role.join(", ")}`, `Opens in ${file.opensWith}`].filter(Boolean).map((t) => ({ text: t as string })),
      { text: "" },
      { text: w.summary, tone: "muted" },
    ];
  }
  if (kind === "track") {
    const t = c.tracks.find((x) => x.slug === slug);
    if (!t) return [];
    return [
      { text: t.title, tone: "accent" },
      { text: `Artist   ${t.artist}` },
      ...(t.original ? [{ text: `Original ${t.original.title} by ${t.original.artist}` }] : []),
      { text: `Category ${t.category}` },
      ...(t.audio?.duration ? [{ text: `Length   ${Math.floor(t.audio.duration / 60)}:${String(Math.round(t.audio.duration % 60)).padStart(2, "0")}` }] : []),
    ];
  }
  if (kind === "document") {
    const d = c.documents.find((x) => x.slug === slug);
    if (!d) return [];
    return [{ text: d.title, tone: "accent" }, { text: `${d.category} · ${d.date}` }, { text: "" }, { text: d.summary, tone: "muted" }];
  }
  return [{ text: `${file.name} (application)` }];
}

export function run(line: string, cwd: string, ctx: ShellContext): ShellResult {
  const [cmd, ...args] = tokenize(line.trim());
  const arg = args.join(" ");
  const ok = (out: Line[], action?: ShellAction, next = cwd): ShellResult => ({ out, cwd: next, action });
  const err = (text: string) => ok([{ text, tone: "error" }]);
  const here = () => (findNode(ctx.root, cwd) as FsFolder | undefined) ?? ctx.root;

  if (!cmd) return ok([]);
  switch (cmd.toLowerCase()) {
    case "help":
      return ok([...COMMANDS.map(([c, d]) => ({ text: `${c.padEnd(14)} ${d}` })), { text: "" }, { text: "Tab completes names. Up and Down recall earlier commands.", tone: "muted" }]);
    case "pwd":
      return ok([{ text: displayPath(cwd) }]);
    case "ls":
    case "dir": {
      const n = arg ? resolve(ctx.root, cwd, arg) : here();
      if (!n) return err(`ls: ${arg}: no such file or folder`);
      return ok(n.kind === "folder" ? listing(n) : [{ text: fileName(n) }]);
    }
    case "cd": {
      const n = resolve(ctx.root, cwd, arg || "/");
      if (!n) return err(`cd: ${arg}: no such folder`);
      if (n.kind !== "folder") return err(`cd: ${arg}: not a folder (try: open ${arg})`);
      return ok([], undefined, n.id);
    }
    case "tree": {
      const n = arg ? resolve(ctx.root, cwd, arg) : here();
      if (!n || n.kind !== "folder") return err(`tree: ${arg}: no such folder`);
      return ok([{ text: displayPath(n.id), tone: "dir" }, ...tree(n)]);
    }
    case "open":
    case "start": {
      if (!arg) return err("open: name a file, folder or app");
      const n = resolve(ctx.root, cwd, arg);
      if (n?.kind === "folder") return ok([{ text: `Opening ${n.name} in Files`, tone: "muted" }], { type: "open", appId: "explorer", docId: n.id });
      if (n?.kind === "file") {
        const docId = n.ref.kind === "app" ? undefined : n.ref.slug;
        return ok([{ text: `Opening ${n.name}`, tone: "muted" }], { type: "open", appId: n.opensWith, docId });
      }
      const app = ctx.apps.find((a) => a.id === arg.toLowerCase() || a.name.toLowerCase() === arg.toLowerCase());
      if (app) return ok([{ text: `Opening ${app.name}`, tone: "muted" }], { type: "open", appId: app.id });
      const hit = search(ctx.index, arg, 1)[0];
      if (hit) return ok([{ text: `Opening ${hit.title}`, tone: "muted" }], { type: "open", ...hit.open });
      return err(`open: ${arg}: nothing by that name`);
    }
    case "cat":
    case "type": {
      const n = arg ? resolve(ctx.root, cwd, arg) : undefined;
      if (!n) return err(`cat: ${arg || "?"}: no such file`);
      if (n.kind === "folder") return err(`cat: ${arg}: is a folder`);
      return ok(details(n, ctx.catalog));
    }
    case "find":
    case "search": {
      if (!arg) return err("find: what should I look for?");
      const hits = search(ctx.index, arg, 12);
      if (!hits.length) return ok([{ text: `Nothing matches "${arg}".`, tone: "muted" }]);
      return ok(hits.map((h) => ({ text: `${h.kind.padEnd(9)} ${h.title}${h.subtitle ? `  ·  ${h.subtitle}` : ""}` })));
    }
    case "rm":
    case "del": {
      if (!args.length) return err("rm: name a file");
      const files: FsFile[] = [];
      for (const a of args) {
        const n = resolve(ctx.root, cwd, a);
        if (!n) return err(`rm: ${a}: no such file`);
        if (n.kind === "folder") return err(`rm: ${a}: folders stay where they are`);
        if (n.ref.kind === "app") return err(`rm: ${a}: applications can't be removed`);
        files.push(n);
      }
      return ok([{ text: `Moved ${files.length === 1 ? files[0].name : `${files.length} files`} to the Recycle Bin.`, tone: "muted" }], { type: "trash", ids: files.map((f) => f.id) });
    }
    case "apps":
      return ok(ctx.apps.map((a) => ({ text: `${a.id.padEnd(14)} ${a.name}` })));
    case "whoami":
      return ok([{ text: ctx.catalog.profile.name }, ...(ctx.catalog.profile.disciplines.length ? [{ text: ctx.catalog.profile.disciplines.join(" · "), tone: "muted" as const }] : [])]);
    case "about":
    case "uname":
    case "ver": {
      const files = allFiles(ctx.root).length;
      return ok([
        { text: `${ctx.system.name} ${ctx.system.version}`, tone: "accent" },
        { text: `Build      ${ctx.system.build}` },
        { text: `Owner      ${ctx.catalog.profile.name}` },
        { text: `Files      ${files}` },
        { text: `Apps       ${ctx.apps.length}` },
      ]);
    }
    case "date":
      return ok([{ text: ctx.now.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" }) }]);
    case "echo":
      return ok([{ text: arg }]);
    case "clear":
    case "cls":
      return { out: [], cwd, action: { type: "clear" } };
    case "exit":
      return { out: [], cwd, action: { type: "exit" } };
    case "sudo":
      return err("sudo: this computer belongs to its owner. Nice try.");
    default:
      return err(`${cmd}: command not found. Type help for a list.`);
  }
}

/** Tab completion for the last word: returns the completed line, or the candidates when ambiguous. */
export function complete(line: string, cwd: string, ctx: Pick<ShellContext, "root">): { line: string; options: string[] } {
  const m = /^(.*?)(\S*)$/.exec(line)!;
  const [, before, word] = m;
  if (!before.trim()) {
    const opts = COMMANDS.map(([c]) => c.split(" ")[0]).filter((c) => c.startsWith(word.toLowerCase()));
    return opts.length === 1 ? { line: `${opts[0]} `, options: [] } : { line, options: opts };
  }
  const slash = word.lastIndexOf("/");
  const dirPart = slash >= 0 ? word.slice(0, slash + 1) : "";
  const stem = word.slice(slash + 1).toLowerCase();
  const dir = dirPart ? resolve(ctx.root, cwd, dirPart) : findNode(ctx.root, cwd);
  if (!dir || dir.kind !== "folder") return { line, options: [] };
  const names = dir.children.map((c) => (c.kind === "folder" ? `${seg(c)}/` : fileName(c))).filter((n) => n.toLowerCase().startsWith(stem));
  if (names.length === 1) return { line: `${before}${dirPart}${names[0]}${names[0].endsWith("/") ? "" : " "}`, options: [] };
  let common = names[0] ?? "";
  for (const n of names) while (!n.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1);
  return { line: common.length > stem.length ? `${before}${dirPart}${common}` : line, options: names };
}
