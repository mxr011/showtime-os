/**
 * System state: power phase, preferences and notifications. Pure reducer.
 */
import type { Prefs } from "../persistence.ts";
import { DEFAULT_PREFS } from "../persistence.ts";

export type Phase = "boot" | "desktop" | "restarting";

export type Notice = { id: number; title: string; body?: string; appId?: string };

export type SystemState = {
  phase: Phase;
  /** true once prefs were read from storage on the client (avoids hydration mismatch) */
  ready: boolean;
  /** first visit: full boot. Returning: short boot. */
  returning: boolean;
  prefs: Prefs;
  notices: Notice[];
  noticeSeq: number;
};

export type SystemAction =
  | { type: "hydrate"; prefs: Prefs }
  | { type: "bootDone" }
  | { type: "restart" }
  | { type: "setPrefs"; prefs: Partial<Prefs> }
  | { type: "notify"; notice: Omit<Notice, "id"> }
  | { type: "dismiss"; id: number }
  | { type: "trash"; ids: string[] }
  | { type: "restore"; ids: string[] }
  | { type: "emptyTrash" };

export const initialSystem: SystemState = {
  phase: "boot",
  ready: false,
  returning: false,
  prefs: { ...DEFAULT_PREFS },
  notices: [],
  noticeSeq: 0,
};

const MAX_NOTICES = 4;

export function systemReducer(s: SystemState, a: SystemAction): SystemState {
  switch (a.type) {
    case "hydrate":
      return { ...s, ready: true, returning: a.prefs.booted, prefs: a.prefs };
    case "bootDone":
      if (s.phase === "desktop") return s;
      return { ...s, phase: "desktop", prefs: { ...s.prefs, booted: true } };
    case "restart":
      return { ...s, phase: "boot", returning: true };
    case "setPrefs":
      return { ...s, prefs: { ...s.prefs, ...a.prefs } };
    case "notify": {
      const id = s.noticeSeq + 1;
      return { ...s, noticeSeq: id, notices: [...s.notices, { ...a.notice, id }].slice(-MAX_NOTICES) };
    }
    case "dismiss":
      return { ...s, notices: s.notices.filter((n) => n.id !== a.id) };
    case "trash": {
      const add = [...new Set(a.ids)].filter((id) => !s.prefs.trash.includes(id));
      return add.length ? { ...s, prefs: { ...s.prefs, trash: [...s.prefs.trash, ...add] } } : s;
    }
    case "restore":
      return { ...s, prefs: { ...s.prefs, trash: s.prefs.trash.filter((id) => !a.ids.includes(id)) } };
    case "emptyTrash":
      return s.prefs.trash.length ? { ...s, prefs: { ...s.prefs, trash: [], purged: [...new Set([...s.prefs.purged, ...s.prefs.trash])] } } : s;
  }
}
