"use client";

import { useEffect, useRef } from "react";
import { MotionConfig, animate, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import { cn } from "cn";

/** House easing: fast out, long settle — like a heavy vault door. */
export const EASE = [0.22, 1, 0.36, 1] as const;

/** Global motion defaults; honours the OS "reduce motion" setting everywhere. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.6, ease: EASE }}>
      {children}
    </MotionConfig>
  );
}

/** Fade + rise into view (once). */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 18,
  amount = 0.3,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  amount?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

const groupV: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } } };
const itemV: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

/** Staggered group: children wrapped in <StaggerItem> animate in sequence. */
export function Stagger({
  children,
  className,
  as = "div",
  inView = false,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "ul" | "ol";
  inView?: boolean;
}) {
  const C = as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  const trigger = inView
    ? { whileInView: "show", viewport: { once: true, amount: 0.2 } }
    : { animate: "show" };
  return (
    <C className={className} variants={groupV} initial="hidden" {...trigger}>
      {children}
    </C>
  );
}

export function StaggerItem({ children, className, as = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "li" }) {
  const C = as === "li" ? motion.li : motion.div;
  return (
    <C className={className} variants={itemV}>
      {children}
    </C>
  );
}

/** Headline whose words rise out of a baseline mask, one after another. */
export function KineticText({
  segments,
  className,
  delay = 0,
}: {
  segments: { text: string; className?: string }[];
  className?: string;
  delay?: number;
}) {
  const words = segments.flatMap((s) => s.text.split(" ").filter(Boolean).map((w) => ({ w, c: s.className })));
  return (
    <span className={className}>
      <span className="sr-only">{segments.map((s) => s.text).join(" ")}</span>
      <span aria-hidden>
        {words.map(({ w, c }, i) => (
          <span key={i} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
            <motion.span
              className={cn("inline-block", c)}
              initial={{ y: "110%", rotate: 4 }}
              animate={{ y: "0%", rotate: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.055 }}
            >
              {w}
            </motion.span>
            {i < words.length - 1 && " "}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Rolls a number up from `from` to `value` when it scrolls into view.
 * Writes straight to the DOM (no React state per frame); reduced motion shows the final value.
 */
export function CountUp({
  value,
  from = 0,
  prefix = "$",
  suffix = "",
  decimals = 2,
  duration = 1.4,
  delay = 0,
  className,
}: {
  value: number;
  from?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const fmt = (n: number) =>
    `${prefix}${n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = fmt(value);
      return;
    }
    if (!inView) return;
    const c = animate(from, value, {
      duration,
      delay,
      ease: EASE,
      onUpdate: (n) => (el.textContent = fmt(n)),
    });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduce, value, from, duration, delay]);

  return (
    <span className={cn("tabular-nums", className)} aria-label={fmt(value)}>
      <span ref={ref} aria-hidden>
        {fmt(from)}
      </span>
    </span>
  );
}

/** Rubber stamp that slams onto the page. */
export function Stamp({
  children,
  className,
  delay = 0,
  rotate = -8,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  rotate?: number;
}) {
  return (
    <motion.span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border-2 border-current px-2 py-0.5 font-mono text-[11px] font-semibold tracking-[0.18em] uppercase",
        className,
      )}
      initial={{ opacity: 0, scale: 2.4, rotate: rotate - 14 }}
      animate={{ opacity: 1, scale: 1, rotate }}
      transition={{ type: "spring", stiffness: 520, damping: 22, mass: 0.9, delay }}
    >
      {children}
    </motion.span>
  );
}

const BURST = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2 + (i % 2 ? 0.12 : 0);
  const d = i % 3 === 0 ? 96 : i % 3 === 1 ? 72 : 120;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: (a * 180) / Math.PI, long: i % 3 !== 1 };
});

/** One-shot celebratory burst of engraved strokes radiating from the centre. */
export function Burst({ className, delay = 0.15 }: { className?: string; delay?: number }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute inset-0 flex items-center justify-center", className)}>
      {BURST.map((p, i) => (
        <motion.span
          key={i}
          className={cn("absolute rounded-full", p.long ? "h-[3px] w-4 bg-lime" : "size-1.5 bg-current")}
          style={{ rotate: p.r }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{ x: p.x, y: p.y, opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
          transition={{ duration: 1.1, ease: EASE, delay: delay + (i % 4) * 0.03 }}
        />
      ))}
    </span>
  );
}

// ---------- Guilloché: the banknote-engraving motif behind "money held safely" ----------

function rosette(R: number, a: number, n: number, phase: number, steps = 240) {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = R + a * Math.sin(n * t + phase);
    const x = r * Math.cos(t);
    const y = r * Math.sin(t);
    d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d + "Z";
}

const BANDS = {
  outer: Array.from({ length: 7 }, (_, i) => rosette(85, 10, 14, (i / 7) * Math.PI * 2)),
  inner: Array.from({ length: 6 }, (_, i) => rosette(61, 7, 10, (i / 6) * Math.PI * 2)),
  core: Array.from({ length: 5 }, (_, i) => rosette(40, 6, 7, (i / 5) * Math.PI * 2)),
};

/**
 * Concentric guilloché rosette (viewBox -100..100). Strokes use currentColor.
 * `draw` traces the lines in on mount; `spin` slowly rotates the bands in opposite directions.
 */
export function Guilloche({
  className,
  draw = false,
  spin = true,
  bands = ["outer", "inner", "core"],
  strokeWidth = 0.35,
}: {
  className?: string;
  draw?: boolean;
  spin?: boolean;
  bands?: (keyof typeof BANDS)[];
  strokeWidth?: number;
}) {
  return (
    <svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeWidth={strokeWidth} aria-hidden className={className}>
      {bands.map((b, bi) => (
        <g
          key={b}
          className={spin ? (bi % 2 ? "animate-spin-slower" : "animate-spin-slow") : undefined}
          style={{ transformOrigin: "0 0", transformBox: "view-box" }}
        >
          {BANDS[b].map((d, i) =>
            draw ? (
              <motion.path
                key={i}
                d={d}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.6, ease: EASE, delay: bi * 0.25 + i * 0.04 }}
              />
            ) : (
              <path key={i} d={d} />
            ),
          )}
        </g>
      ))}
    </svg>
  );
}

/** Circular engraved caption (e.g. "HELD IN ESCROW ·") that slowly turns. */
export function SealText({ text, className, spin = true }: { text: string; className?: string; spin?: boolean }) {
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden className={className}>
      <defs>
        <path id="seal-text-path" d="M0 -91 A91 91 0 1 1 -0.01 -91" />
      </defs>
      <g className={spin ? "animate-spin-slower" : undefined} style={{ transformOrigin: "0 0", transformBox: "view-box" }}>
        <text fill="currentColor" fontSize="8" className="font-mono font-medium uppercase">
          <textPath href="#seal-text-path" textLength="566" lengthAdjust="spacing">
            {text}
          </textPath>
        </text>
      </g>
    </svg>
  );
}
