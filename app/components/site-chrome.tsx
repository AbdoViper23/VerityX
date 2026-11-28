import Link from "next/link";
import { Lock } from "lucide-react";
import { Logo } from "@/components/brand";

export function SiteHeader() {
  return (
    <header className="pt-safe sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4">
        <Link href="/" className="-m-1.5 flex items-center rounded-lg p-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-xs font-medium text-amber-800"
          title="Running on Solana devnet with test USDC — no real money moves."
        >
          <span className="size-1.5 rounded-full bg-warning" />
          Test mode
        </span>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="pb-safe mt-auto border-t border-border/60">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pt-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
        <p className="flex items-center gap-1.5">
          <Lock className="size-3.5 text-brand" />
          Payments held in an on-chain escrow on Solana devnet.
        </p>
        <nav className="flex items-center gap-1">
          <Link href="/sell" className="rounded-md px-2 py-2 hover:text-foreground">
            Sell
          </Link>
          <span aria-hidden>·</span>
          <Link href="/courier" className="rounded-md px-2 py-2 hover:text-foreground">
            Courier
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/** Standard mobile-first page column. */
export function PageColumn({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-5 pb-10 ${className}`}>{children}</main>;
}

/** Page title block with an optional eyebrow and subtitle. */
export function PageTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col gap-1">
      {eyebrow && <p className="text-xs font-semibold tracking-wider text-brand uppercase">{eyebrow}</p>}
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
      {subtitle && <p className="text-[15px] text-muted-foreground">{subtitle}</p>}
    </div>
  );
}
