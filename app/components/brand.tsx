import { cn } from "cn";

/*
 * VerityX mark — "Soft check": a tick (delivery verified) that holds a diamond (the buyer's payment)
 * in its crook until hand-off. Masters + guidelines live in /brand/logo. Geometry is on a 256 grid.
 */
const TICK = "M110.73 194.83A10.00 10.00 0 0 1 96.59 194.83L37.07 135.31A10.00 10.00 0 0 1 37.07 121.17L52.39 105.85A10.00 10.00 0 0 1 66.54 105.85L103.66 142.97L189.46 57.17A10.00 10.00 0 0 1 203.61 57.17L218.93 72.49A10.00 10.00 0 0 1 218.93 86.63Z";
const PAYMENT = "M96.59 66.89A10.00 10.00 0 0 1 110.73 66.89L129.20 85.36A10.00 10.00 0 0 1 129.20 99.50L110.73 117.97A10.00 10.00 0 0 1 96.59 117.97L78.12 99.50A10.00 10.00 0 0 1 78.12 85.36Z";
const TICK_ICON = "M118.10 180.76A12.00 12.00 0 0 1 101.13 180.76L61.49 141.12A12.00 12.00 0 0 1 61.49 124.14L68.71 116.92A12.00 12.00 0 0 1 85.68 116.92L109.61 140.86L170.32 80.15A12.00 12.00 0 0 1 187.29 80.15L194.51 87.37A12.00 12.00 0 0 1 194.51 104.34Z";
const PAYMENT_ICON = "M101.13 75.24A12.00 12.00 0 0 1 118.10 75.24L128.50 85.64A12.00 12.00 0 0 1 128.50 102.61L118.10 113.02A12.00 12.00 0 0 1 101.13 113.02L90.73 102.61A12.00 12.00 0 0 1 90.73 85.64Z";

/** One-colour mark (inherits currentColor). Pass `accent` to paint the payment diamond separately. */
export function LogoGlyph({ className, accent, ...props }: React.SVGProps<SVGSVGElement> & { accent?: string }) {
  return (
    <svg viewBox="30 50 196 152" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d={TICK} />
      <path d={PAYMENT} fill={accent} />
    </svg>
  );
}

/** Full-colour mark: brand-green tick, vermilion payment. */
export function LogoSymbol({ className }: { className?: string }) {
  return <LogoGlyph className={cn("text-brand", className)} accent="var(--seal)" />;
}

/** The app-icon tile (ink tile, paper tick, lime payment). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="256" height="256" rx="56" fill="var(--ink)" />
      <path d={TICK_ICON} fill="var(--paper)" />
      <path d={PAYMENT_ICON} fill="var(--lime)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-bold tracking-[-0.03em] text-brand-ink", className)}>
      Verity<span className="text-brand">X</span>
    </span>
  );
}

/** Horizontal lockup: colour mark + wordmark. */
export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg", className)} aria-label="VerityX">
      <LogoSymbol className={cn("h-[1.15em] w-auto shrink-0", markClassName)} />
      <Wordmark />
    </span>
  );
}
