"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bike, Check, Landmark, Store, UserRound } from "lucide-react";
import { cn } from "cn";
import { CountUp, EASE, Stamp } from "@/components/motion";
import { VaultSeal, type SealState } from "@/components/vault-seal";

const CAPTIONS = [
  { n: "01", t: "Buyer pays $44.00 — logged in with Google." },
  { n: "02", t: "Locked in escrow. The seller can't touch it." },
  { n: "03", t: "Item checked at the door. Courier scans the QR." },
  { n: "04", t: "One transaction pays everyone. Done." },
];

const PAYOUTS = [
  { icon: Store, label: "Seller", value: 39.4 },
  { icon: Bike, label: "Courier", value: 4 },
  { icon: Landmark, label: "Fee 1.5%", value: 0.6 },
];

const n = 21;
const QR_CELLS: [number, number][] = [];
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const finder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    if (!finder && (x * 7 + y * 13 + x * y * 3) % 5 < 2) QR_CELLS.push([x, y]);
  }

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" rx="1.2" />
      <rect x="1" y="1" width="5" height="5" rx=".8" fill="white" />
      <rect x="2" y="2" width="3" height="3" rx=".5" />
    </g>
  );
}

/** Deterministic mini QR (finder squares + pseudo-random modules) — decorative only. */
export function MiniQr({ className }: { className?: string }) {
  const cells = QR_CELLS;
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className={className} fill="currentColor" aria-hidden>
      <rect x="-1" y="-1" width={n + 2} height={n + 2} rx="2" fill="white" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" rx=".25" />
      ))}
      <Finder x={0} y={0} />
      <Finder x={n - 7} y={0} />
      <Finder x={0} y={n - 7} />
    </svg>
  );
}

/**
 * Looping hero illustration of the escrow: buyer → vault seal → seller / courier / fee.
 * Four beats, ~2.6s each. Reduced motion pins the final "paid out" frame.
 */
export function EscrowFlow({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduce) {
      // Pin the final "paid out" frame (async so SSR markup still hydrates).
      const t = setTimeout(() => setStep(3), 0);
      return () => clearTimeout(t);
    }
    const t = setInterval(() => setStep((s) => s + 1), 2600);
    return () => clearInterval(t);
  }, [reduce]);

  const phase = step % 4;
  const cycle = Math.floor(step / 4);
  const seal: SealState = phase === 0 ? "open" : phase === 3 ? "released" : "locked";

  return (
    <div
      className={cn("surface-ink relative isolate overflow-hidden rounded-[2rem] p-5 text-paper shadow-2xl shadow-ink/30 sm:p-6", className)}
      aria-label="Animated diagram: buyer pays, money is held in escrow, courier scans the QR, seller and courier are paid."
      role="img"
    >
      <div aria-hidden className="bg-hatch pointer-events-none absolute inset-0 -z-10 text-paper opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]" />

      {/* Buyer */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-paper/10 ring-1 ring-paper/15">
            <UserRound className="size-4" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Buyer</p>
            <p className="font-mono text-[10px] tracking-wider text-paper/55 uppercase">Google login · no wallet</p>
          </div>
        </div>
        <span className="rounded-full bg-paper/10 px-3 py-1 font-mono text-sm font-medium tabular-nums ring-1 ring-paper/15">$44.00</span>
      </div>

      {/* Track + vault */}
      <div className="relative mx-auto mt-2 flex h-[15.5rem] w-full max-w-[19rem] flex-col items-center">
        <div className="relative h-10 w-px bg-gradient-to-b from-paper/0 via-paper/30 to-paper/30">
          <AnimatePresence>
            {phase === 0 && (
              <motion.span
                key={`coin-${cycle}`}
                className="absolute left-1/2 flex size-6 -translate-x-1/2 items-center justify-center rounded-full bg-lime font-mono text-[11px] font-bold text-ink shadow-[0_0_16px_var(--lime)]"
                initial={{ top: -12, opacity: 0, scale: 0.6 }}
                animate={{ top: 34, opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.5] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: EASE, delay: 0.3 }}
              >
                $
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="relative">
          <VaultSeal state={seal} className="w-[12.5rem] text-paper/70" />
          <AnimatePresence>
            {(phase === 1 || phase === 2) && (
              <motion.span
                key={`stamp-${cycle}`}
                className="absolute -top-1 -right-6"
                exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.25 } }}
              >
                <Stamp className="bg-ink/80 text-seal backdrop-blur" delay={0.25}>
                  Held
                </Stamp>
              </motion.span>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {phase === 2 && (
              <motion.div
                key={`qr-${cycle}`}
                className="absolute top-1/2 -left-14 w-16 -translate-y-1/2 sm:-left-20 sm:w-[4.5rem]"
                initial={{ opacity: 0, x: -16, rotate: -10 }}
                animate={{ opacity: 1, x: 0, rotate: -6 }}
                exit={{ opacity: 0, x: -10, transition: { duration: 0.25 } }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
              >
                <div className="relative overflow-hidden rounded-lg bg-white p-1 shadow-lg ring-1 ring-black/10">
                  <MiniQr className="block w-full text-ink" />
                  <span className="animate-scan absolute inset-x-1 top-0 h-0.5 rounded-full bg-lime shadow-[0_0_10px_2px_var(--lime)]" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Payout fan */}
        <svg viewBox="0 0 300 40" className="absolute bottom-0 left-1/2 h-10 w-[19rem] -translate-x-1/2 overflow-visible" fill="none" aria-hidden>
          {["M150 0 C150 20 50 20 50 40", "M150 0 L150 40", "M150 0 C150 20 250 20 250 40"].map((d, i) => (
            <g key={d}>
              <path d={d} stroke="currentColor" className="text-paper/20" strokeWidth="1" strokeDasharray="3 4" />
              {phase === 3 && (
                <motion.path
                  key={`fan-${cycle}`}
                  d={d}
                  stroke="var(--lime)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.7, ease: EASE, delay: 0.25 + i * 0.08 }}
                />
              )}
            </g>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {PAYOUTS.map((p, i) => {
          const on = phase === 3;
          return (
            <div
              key={p.label}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-2xl px-1.5 py-2.5 text-center ring-1 transition-[background-color,box-shadow,color] duration-500",
                on ? "bg-paper text-ink ring-paper" : "bg-paper/5 text-paper/60 ring-paper/10",
              )}
            >
              <span className={cn("flex size-7 items-center justify-center rounded-full transition-colors duration-500", on ? "bg-lime" : "bg-paper/10")}>
                {on ? <Check className="size-3.5" strokeWidth={3} /> : <p.icon className="size-3.5" />}
              </span>
              <span className="font-mono text-[9.5px] tracking-[0.12em] uppercase opacity-70">{p.label}</span>
              {on ? (
                <CountUp key={`c-${cycle}`} value={p.value} className="font-mono text-sm font-semibold" duration={0.9} delay={0.35 + i * 0.08} />
              ) : (
                <span className="font-mono text-sm font-semibold tabular-nums">—</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Caption + progress */}
      <div className="mt-5 flex flex-col gap-3 border-t border-paper/10 pt-4">
        <div className="relative h-11 overflow-hidden" aria-live="polite">
          <AnimatePresence initial={false}>
            <motion.p
              key={phase}
              className="absolute inset-0 flex items-start gap-3 text-[15px] leading-snug"
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <span className="pt-0.5 font-mono text-[11px] text-lime">{CAPTIONS[phase].n}</span>
              <span className="text-paper/90">{CAPTIONS[phase].t}</span>
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="grid grid-cols-4 gap-1.5" aria-hidden>
          {CAPTIONS.map((c, i) => (
            <span key={c.n} className="relative h-1 overflow-hidden rounded-full bg-paper/15">
              {i < phase && <span className="absolute inset-0 bg-lime/70" />}
              {i === phase && (
                <motion.span
                  key={`p-${step}`}
                  className="absolute inset-y-0 left-0 bg-lime"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 2.6, ease: "linear" }}
                />
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
