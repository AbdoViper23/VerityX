import Link from "next/link";
import { Logo, LogoGlyph } from "@/components/brand";

export function SiteHeader() {
  return (
    <header className="pt-safe sticky top-0 z-40 border-b border-ink/[0.07] bg-paper/75 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="-m-1.5 flex items-center rounded-lg p-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <nav className="flex items-center gap-0.5 text-sm font-medium text-ink/70 sm:gap-1">
            <Link href="/#how" className="hidden rounded-lg px-3 py-2 transition-colors hover:bg-ink/5 hover:text-ink sm:block">
              How it works
            </Link>
            <Link href="/sell" className="rounded-lg px-2.5 py-2 transition-colors hover:bg-ink/5 hover:text-ink sm:px-3">
              Sell
            </Link>
            <Link href="/courier" className="rounded-lg px-2.5 py-2 transition-colors hover:bg-ink/5 hover:text-ink sm:px-3">
              Deliver
            </Link>
          </nav>
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.12em] whitespace-nowrap text-paper uppercase sm:px-3"
            title="Test mode: Solana devnet with test USDC. No real money moves."
          >
            <span className="size-1.5 rounded-full bg-lime" />
            Test mode
          </span>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="pb-safe mt-auto border-t border-ink/[0.08]">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-4 px-4 pt-7 sm:flex-row sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
          <LogoGlyph className="h-3 w-auto text-brand" />
          Test mode · Solana devnet · no real money
        </p>
        <nav className="flex items-center gap-1 text-sm text-muted-foreground">
          <Link href="/sell" className="rounded-md px-2.5 py-2 transition-colors hover:text-ink">
            Sell
          </Link>
          <span aria-hidden className="text-border">
            /
          </span>
          <Link href="/courier" className="rounded-md px-2.5 py-2 transition-colors hover:text-ink">
            Deliver
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** Standard mobile-first page column. */
export function PageColumn({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-6 pb-12 ${className}`}>{children}</main>;
}

/** Engraved eyebrow label: mono caps with a short rule. */
export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-brand uppercase ${className}`}>
      <span aria-hidden className="h-px w-5 bg-current" />
      {children}
    </p>
  );
}

/** Page title block with an optional eyebrow and subtitle. */
export function PageTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="animate-in fade-in-0 slide-in-from-bottom-2 flex flex-col gap-2 duration-700">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 className="font-display text-[2.6rem] leading-[0.95] tracking-[-0.02em] text-balance text-ink">{title}</h1>
      {subtitle && <p className="text-[15px] text-pretty text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
