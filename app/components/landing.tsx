"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { cn } from "cn";
import { EASE } from "@/components/motion";

/** A hairline that draws itself as its section scrolls through the viewport. */
export function ScrollLine({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  return (
    <div ref={ref} className={cn("relative h-px w-full bg-ink/10", className)} aria-hidden>
      <motion.div className="absolute inset-0 origin-left bg-ink" style={{ scaleX }} />
    </div>
  );
}

/** Element that drifts upward slightly as the page scrolls (parallax). */
export function Parallax({ children, className, distance = 60 }: { children: React.ReactNode; className?: string; distance?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);
  return (
    <motion.div ref={ref} className={className} style={{ y }}>
      {children}
    </motion.div>
  );
}

/** Gentle idle float for decorative chips. */
export function Float({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: [0, -6, 0], scale: 1 }}
      transition={{
        opacity: { duration: 0.6, delay },
        scale: { duration: 0.6, delay, ease: EASE },
        y: { duration: 5, repeat: Infinity, ease: "easeInOut", delay: delay + 0.6 },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Deadline ring that winds down when scrolled into view. */
export function CountdownRing({ className }: { className?: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="7" />
      <motion.circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        transform="rotate(-90 50 50)"
        initial={{ strokeDashoffset: 0 }}
        whileInView={{ strokeDashoffset: c * 0.92 }}
        viewport={{ once: true, amount: 0.8 }}
        transition={{ duration: 2.4, ease: [0.65, 0, 0.35, 1] }}
      />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="50"
          y1="17"
          x2="50"
          y2={i % 3 ? "20" : "23"}
          stroke="currentColor"
          strokeOpacity=".5"
          strokeWidth="1.5"
          transform={`rotate(${i * 30} 50 50)`}
        />
      ))}
    </svg>
  );
}

/** Hand-drawn underline swash that traces itself under a word. */
export function Swash({ className, delay = 0.9 }: { className?: string; delay?: number }) {
  return (
    <svg viewBox="0 0 300 24" preserveAspectRatio="none" className={className} fill="none" aria-hidden>
      <motion.path
        d="M4 16 C 60 6, 120 4, 180 9 S 270 18, 296 8"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: EASE, delay }}
      />
    </svg>
  );
}
