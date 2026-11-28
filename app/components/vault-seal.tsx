"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Lock, LockOpen, RotateCcw } from "lucide-react";
import { cn } from "cn";
import { LogoGlyph } from "@/components/brand";
import { Burst, EASE, Guilloche, SealText } from "@/components/motion";

export type SealState = "open" | "locked" | "released" | "returned";

const CAPTION: Record<SealState, string> = {
  open: "VerityX protected checkout · awaiting payment · ",
  locked: "Held in escrow · protected until delivery · ",
  released: "Released on delivery · seller & courier paid · ",
  returned: "Returned to buyer · escrow closed · ",
};

/**
 * The signature "vault seal": engraved guilloché rings around a state disc.
 * Lines draw in on mount, the bands slowly counter-rotate, and the centre morphs per state.
 * Colours: rings use currentColor; set `text-*` on the wrapper.
 */
export function VaultSeal({
  state,
  className,
  draw = true,
  inverse = false,
}: {
  state: SealState;
  className?: string;
  draw?: boolean;
  /** Use on lime surfaces: the "released" disc turns ink. */
  inverse?: boolean;
}) {
  return (
    <div className={cn("relative aspect-square", className)}>
      <Guilloche draw={draw} className="absolute inset-0 size-full opacity-70" />
      <SealText text={CAPTION[state].repeat(2)} className="absolute inset-0 size-full opacity-80" />
      <div className="absolute inset-[29%] flex items-center justify-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={state}
            className={cn(
              "relative flex size-full items-center justify-center rounded-full",
              state === "open" && "border-2 border-dashed border-current/40",
              state === "locked" && "bg-ink text-lime shadow-[0_0_0_6px_color-mix(in_oklch,var(--ink)_18%,transparent)]",
              state === "released" && !inverse && "bg-lime text-ink shadow-[0_0_0_6px_color-mix(in_oklch,var(--lime)_30%,transparent)]",
              state === "released" && inverse && "bg-ink text-lime shadow-[0_0_0_6px_color-mix(in_oklch,var(--ink)_15%,transparent)]",
              state === "returned" && "bg-seal text-white",
            )}
            initial={{ scale: 0.6, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 1.25, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 20 }}
          >
            {state === "open" && <LogoGlyph className="h-[38%] w-auto opacity-50" />}
            {state === "locked" && <LockShut />}
            {state === "released" && (
              <>
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 14, delay: 0.1 }}
                >
                  <Check className="size-[42%] min-h-6 min-w-6" strokeWidth={3} />
                </motion.span>
                <Burst className={inverse ? "text-ink [&>span]:bg-ink" : "text-paper"} />
              </>
            )}
            {state === "returned" && <RotateCcw className="size-[40%]" strokeWidth={2.5} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Padlock that starts open and clicks shut. */
function LockShut() {
  return (
    <span className="relative flex size-[44%] items-center justify-center">
      <motion.span
        className="absolute inset-0 flex items-center justify-center"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.15, delay: 0.35 }}
      >
        <LockOpen className="size-full" strokeWidth={2.25} />
      </motion.span>
      <motion.span
        className="absolute inset-0 flex items-center justify-center"
        initial={{ opacity: 0, y: -3 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.35, ease: EASE }}
      >
        <Lock className="size-full" strokeWidth={2.25} />
      </motion.span>
    </span>
  );
}
