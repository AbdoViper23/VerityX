import { cn } from "cn";

/**
 * VerityX mark: a V that cradles a square — the order's value held safely until hand-off.
 * Drawn on a 256 grid; arms and the held square share 45° edges so the gap stays even.
 */
export function LogoGlyph({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="28 24 200 168" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d="M28 92 62 58 128 124 194 58 228 92 128 192Z" />
      <path d="M128 24 166 62 128 100 90 62Z" />
    </svg>
  );
}

/** The app-icon tile (brand green square, white mark). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="256" height="256" rx="60" fill="var(--brand)" />
      <g fill="#fff" transform="translate(128 130) scale(.8) translate(-128 -108)">
        <path d="M28 92 62 58 128 124 194 58 228 92 128 192Z" />
        <path d="M128 24 166 62 128 100 90 62Z" />
      </g>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-semibold tracking-[-0.03em] text-brand-ink", className)}>
      Verity<span className="text-brand">X</span>
    </span>
  );
}

/** Horizontal lockup: mark + wordmark. */
export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg", className)} aria-label="VerityX">
      <LogoMark className={cn("size-7", markClassName)} />
      <Wordmark />
    </span>
  );
}
