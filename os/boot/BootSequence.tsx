"use client";
import { useEffect, useRef } from "react";
import { IDENTITIES, type IdentityId } from "../identity";
import { Mark } from "@/ui/Mark";

type Props = {
  identity: IdentityId;
  /** returning visitor: short boot */
  returning: boolean;
  owner: string;
  /** gesture = the visitor skipped with a click or key (audio may play) */
  onDone: (gesture: boolean) => void;
};

export const BOOT_MS = { first: 3600, returning: 1100, reduced: 700 } as const;

const fps = 25;
const timecode = (ms: number) => {
  const f = Math.floor((ms / 1000) * fps);
  const s = Math.floor(f / fps);
  return `00:00:${String(s).padStart(2, "0")}:${String(f % fps).padStart(2, "0")}`;
};

/**
 * Boot: black → mark → name → progress → desktop. About 3.6 s on a first visit,
 * about 1.1 s when returning, and a still frame (no motion) under reduced motion.
 * Any click or key skips. Web Animations API only: no animation library on the critical path.
 */
export function BootSequence({ identity, returning, owner, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const idn = IDENTITIES[identity];

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    done.current = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = <T extends Element>(sel: string) => el.querySelector<T>(sel);
    const mark = q<HTMLElement>("[data-boot-mark]");
    const word = q<HTMLElement>("[data-boot-word]");
    const fill = q<HTMLElement>("[data-boot-fill]");
    const ring = q<SVGCircleElement>("[data-boot-ring]");
    const tc = q<HTMLElement>("[data-boot-tc]");
    const flash = q<HTMLElement>("[data-boot-flash]");
    const anims: Animation[] = [];
    const a = (target: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      if (!target) return;
      anims.push(target.animate(frames, { fill: "both", easing: "cubic-bezier(0.16, 1, 0.3, 1)", ...opts }));
    };

    let total: number;
    if (reduced) {
      total = BOOT_MS.reduced;
    } else if (returning) {
      total = BOOT_MS.returning;
      a(fill, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700, delay: 50, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
      a(ring, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 700, delay: 50 });
    } else {
      total = BOOT_MS.first;
      if (identity === "kelvin") {
        a(mark, [{ opacity: 0, transform: "rotate(-120deg) scale(0.9)" }, { opacity: 1, transform: "none" }], { duration: 1100, delay: 400 });
        a(fill, [{ backgroundColor: "var(--os-boot-a)" }, { backgroundColor: "var(--os-boot-b)" }], { duration: 1900, delay: 1100, easing: "linear" });
      } else if (identity === "slate") {
        a(mark, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 400 });
        a(q("[data-mark-clapper]"), [{ transform: "rotate(-22deg)" }, { transform: "rotate(-22deg)", offset: 0.6 }, { transform: "none" }], {
          duration: 900,
          delay: 400,
          easing: "cubic-bezier(0.7, 0, 0.84, 0)",
        });
        a(flash, [{ opacity: 0 }, { opacity: 0.55, offset: 0.2 }, { opacity: 0 }], { duration: 120, delay: 1300, easing: "linear", fill: "none" });
      } else {
        a(mark, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 300 });
        a(q("[data-mark-shadow]"), [{ transform: "translate(-6px, 2px)" }, { transform: "none" }], { duration: 1600, delay: 300 });
      }
      a(word, [{ opacity: 0, letterSpacing: "0.5em" }, { opacity: 1, letterSpacing: "0.32em" }], { duration: 900, delay: 900 });
      a(fill, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 1900, delay: 1100, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
      a(ring, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 1900, delay: 1100, easing: "cubic-bezier(0.65, 0, 0.35, 1)" });
    }

    // Slate: running timecode (stops when boot ends)
    let raf = 0;
    const t0 = performance.now();
    if (tc && !reduced) {
      const tick = () => {
        tc.textContent = timecode(performance.now() - t0);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    const finish = (gesture: boolean) => {
      if (done.current) return;
      done.current = true;
      cancelAnimationFrame(raf);
      anims.forEach((x) => x.finish());
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      const out = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 1 : gesture ? 160 : 420, easing: "ease-out", fill: "forwards" });
      out.onfinish = () => onDone(gesture);
    };
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      finish(true);
    };
    const onPointer = () => finish(true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    const timer = setTimeout(() => finish(false), total - (reduced ? 0 : returning ? 300 : 420));

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      anims.forEach((x) => x.cancel());
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [identity, returning, onDone]);

  return (
    <div ref={root} className="fixed inset-0 z-[2000] grid place-items-center bg-black text-fg" data-testid="boot" data-identity-boot={identity}>
      <div className="flex flex-col items-center gap-7" role="status" aria-label={`${idn.name} is starting`}>
        <div data-boot-mark style={{ color: "var(--os-boot-b)" }}>
          <Mark identity={identity} size={76} />
        </div>
        <p data-boot-word className="pl-[0.32em] text-sm font-light tracking-[0.32em] uppercase" style={{ fontStretch: "125%" }}>
          {idn.name}
        </p>
        <div className="flex h-8 flex-col items-center justify-center gap-2">
          {identity === "umbra" ? (
            <svg width="26" height="26" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.5" />
              <circle data-boot-ring cx="18" cy="18" r="15.9" fill="none" stroke="var(--os-boot-a)" strokeWidth="1.5" pathLength="100" strokeDasharray="100" strokeDashoffset="0" transform="rotate(-90 18 18)" />
            </svg>
          ) : (
            <div className="h-px w-44 overflow-hidden bg-white/12">
              <div data-boot-fill className="h-full w-full origin-left" style={{ background: identity === "kelvin" ? "var(--os-boot-b)" : "var(--os-boot-a)" }} />
            </div>
          )}
          {identity === "slate" && (
            <span data-boot-tc className="meta tabular text-[color:var(--os-boot-a)]">
              00:00:00:00
            </span>
          )}
        </div>
      </div>
      <p className="meta absolute bottom-7 text-faint">Registered to {owner}</p>
      <span className="meta absolute right-6 bottom-7 text-faint">Press any key to skip</span>
      {identity === "slate" && <div data-boot-flash className="pointer-events-none absolute inset-0 bg-white opacity-0" />}
    </div>
  );
}
