import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  Check,
  Link2,
  Lock,
  PackageCheck,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { LogoGlyph } from "@/components/brand";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

const steps = [
  {
    icon: Link2,
    title: "Seller sends a link",
    body: "Create a protected payment link and paste it in WhatsApp or Instagram.",
  },
  {
    icon: Lock,
    title: "Buyer pays, money is held",
    body: "Log in with Google or email and pay in USDC. Funds sit in an on-chain escrow.",
  },
  {
    icon: ScanLine,
    title: "Courier scans, everyone is paid",
    body: "The buyer shows a QR at the door. One Solana transaction pays seller and courier.",
  },
];

const protections = [
  { icon: Lock, title: "Held, not sent", body: "Your payment waits in escrow. The seller can't touch it before delivery." },
  { icon: PackageCheck, title: "Check before you release", body: "Inspect the item at the door. Only your QR releases the money." },
  { icon: RotateCcw, title: "Late? Get it back", body: "If nothing arrives by the deadline, one tap returns your money." },
  { icon: BadgeCheck, title: "Reputation you can verify", body: "Every completed delivery is recorded on-chain — it can't be faked." },
];

function PhonePreview() {
  return (
    <div className="relative mx-auto w-full max-w-[22rem]" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-dots opacity-60 [mask-image:radial-gradient(closest-side,black,transparent)]" />
      <div className="rounded-[2rem] border bg-card p-3 shadow-xl shadow-brand/10">
        <div className="flex flex-col gap-3 rounded-[1.5rem] bg-background p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-14 items-center justify-center rounded-xl bg-gradient-to-br from-stone-100 to-stone-200 text-stone-500">
              <ShoppingBag className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">White sneakers, size 42</p>
              <p className="text-xs text-muted-foreground">from @lucia.store</p>
            </div>
            <p className="text-base font-semibold tabular-nums">$43.00</p>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-accent p-3 text-accent-foreground">
            <ShieldCheck className="mt-0.5 size-5 shrink-0" />
            <p className="text-[13px] leading-snug font-medium">Your money is safe. The seller gets paid only when you show your QR.</p>
          </div>
          <ol className="flex flex-col gap-2 px-1 text-[13px]">
            {["Order created", "Money protected", "Delivered"].map((s, i) => (
              <li key={s} className="flex items-center gap-2.5">
                <span
                  className={`flex size-5 items-center justify-center rounded-full ${i < 2 ? "bg-brand text-white" : "border-2 border-dashed border-border"}`}
                >
                  {i < 2 && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className={i < 2 ? "font-medium" : "text-muted-foreground"}>{s}</span>
              </li>
            ))}
          </ol>
          <div className="flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-medium text-primary-foreground">
            <QrCode className="size-4" /> Show delivery QR
          </div>
        </div>
      </div>
      <div className="absolute -right-2 -bottom-5 flex items-center gap-2 rounded-2xl border bg-card px-3 py-2 shadow-lg sm:-right-8">
        <span className="flex size-8 items-center justify-center rounded-full bg-sky-50 text-sky-700">
          <Bike className="size-4" />
        </span>
        <div className="text-xs leading-tight">
          <p className="font-semibold">Delivered ✓</p>
          <p className="text-muted-foreground">Seller &amp; courier paid</p>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="mx-auto grid w-full max-w-5xl items-center gap-12 px-4 pt-10 pb-16 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-24">
        <div className="flex flex-col gap-6 animate-in fade-in-0 slide-in-from-bottom-3 duration-500">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            <LogoGlyph className="h-3 w-auto text-brand" />
            Escrow checkout for WhatsApp &amp; Instagram sellers
          </span>
          <h1 className="text-[2.5rem] leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
            Pay strangers online like it&apos;s <span className="text-brand">cash on delivery.</span>
          </h1>
          <p className="max-w-lg text-lg text-pretty text-muted-foreground">
            Send a payment link. The buyer&apos;s money is held safely until the item is in their hands — then seller
            and courier are paid in a single tap.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/sell" className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-xl px-6 text-base")}>
              Start selling <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/courier"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-12 rounded-xl bg-card px-6 text-base")}
            >
              <ScanLine className="size-4" /> I&apos;m a courier
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {["Google or email login", "No wallet app needed", "Refund if not delivered"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="size-4 text-brand" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="animate-in fade-in-0 slide-in-from-bottom-4 delay-150 duration-700 fill-mode-both">
          <PhonePreview />
        </div>
      </section>

      <section className="border-y bg-card/60">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-14">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold tracking-wider text-brand uppercase">How it works</p>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Three steps. No trust required.</h2>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="relative flex flex-col gap-3 rounded-2xl border bg-card p-5">
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <s.icon className="size-5" />
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground/60 tabular-nums">0{i + 1}</span>
                </div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-14">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold tracking-wider text-brand uppercase">Buyer protection</p>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your money moves only when the item does.</h2>
        </div>
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {protections.map((p) => (
            <div key={p.title} className="flex gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-card text-brand">
                <p.icon className="size-5" />
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-semibold">{p.title}</p>
                <p className="text-sm text-muted-foreground">{p.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 pb-16">
        <div className="relative overflow-hidden rounded-3xl bg-brand-ink px-6 py-10 text-white sm:px-10">
          <LogoGlyph className="pointer-events-none absolute -right-10 -bottom-12 h-56 w-auto text-white/[0.06]" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">Sell to anyone, get paid for sure.</h2>
              <p className="text-white/70">Create your first protected payment link in about 20 seconds.</p>
            </div>
            <Link
              href="/sell"
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-medium whitespace-nowrap text-[#13302a] transition-colors outline-none hover:bg-white/90 focus-visible:ring-3 focus-visible:ring-white/50 active:translate-y-px"
            >
              Create a payment link <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
