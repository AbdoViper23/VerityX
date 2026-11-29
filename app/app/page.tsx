import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, Lock, RotateCcw, ScanLine, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { LogoGlyph } from "@/components/brand";
import { Eyebrow } from "@/components/site-chrome";
import { CountUp, KineticText, Reveal, Stagger, StaggerItem, Stamp } from "@/components/motion";
import { CountdownRing, Parallax, Swash } from "@/components/landing";
import { EscrowFlow, MiniQr } from "@/components/escrow-flow";
import { VaultSeal } from "@/components/vault-seal";

const ctaInk =
  "press cta-ink inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const ctaGhost =
  "press inline-flex h-13 items-center justify-center gap-2 rounded-full border border-ink/15 bg-card/70 px-7 text-base font-semibold text-ink outline-none backdrop-blur hover:border-ink/35 focus-visible:ring-3 focus-visible:ring-ring/50";

function WhatsAppBubble() {
  return (
    <div className="w-[15.5rem] rounded-2xl rounded-tl-md bg-[#dcf8c6] p-2 text-[13px] text-[#111b21] shadow-xl shadow-ink/15 ring-1 ring-black/5">
      <div className="overflow-hidden rounded-xl bg-white/80">
        <div className="flex items-center gap-2 border-l-4 border-brand px-2.5 py-2">
          <LogoGlyph className="h-3.5 w-auto text-brand" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[12px] font-semibold">White sneakers — $44.00</p>
            <p className="truncate text-[11px] text-black/55">Protected by VerityX · held until delivery</p>
          </div>
        </div>
      </div>
      <p className="px-1 pt-1.5">Hi! Pay here, the money is held until you get it.</p>
      <p className="px-1 text-right text-[10px] text-black/45">10:42 ✓✓</p>
    </div>
  );
}

function StepCard({ n, title, body, children }: { n: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <StaggerItem as="li" className="group flex flex-col gap-5">
      <div className="flex items-baseline gap-3 pt-6">
        <span className="font-display text-6xl leading-none text-ink/90 italic">{n}</span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-3xl bg-card ring-1 ring-ink/[0.08] transition-transform duration-500 ease-(--ease-vault) group-hover:-translate-y-1">
        <div aria-hidden className="bg-dots absolute inset-0 opacity-60" />
        <div className="relative">{children}</div>
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-lg font-semibold tracking-tight text-ink">{title}</h3>
        <p className="text-[15px] text-pretty text-muted-foreground">{body}</p>
      </div>
    </StaggerItem>
  );
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col overflow-x-clip">
      {/* ---------- Hero ---------- */}
      <section className="relative">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10 lg:pt-20 lg:pb-28">
          <div className="flex flex-col gap-7">
            <Reveal y={10}>
              <Eyebrow>For WhatsApp &amp; Instagram sellers</Eyebrow>
            </Reveal>
            <h1 className="font-display text-[3.35rem] leading-[0.92] tracking-[-0.025em] text-ink sm:text-[5.25rem] lg:text-[5.75rem]">
              <KineticText segments={[{ text: "Pay strangers online like it's" }]} />{" "}
              <span className="relative inline-block whitespace-nowrap">
                <KineticText segments={[{ text: "cash on delivery.", className: "italic text-brand" }]} delay={0.32} />
                <Swash className="absolute -bottom-2 left-0 h-4 w-full text-lime sm:-bottom-3 sm:h-5" />
              </span>
            </h1>
            <Reveal delay={0.5} className="flex flex-col gap-7">
              <p className="max-w-[34rem] text-lg leading-relaxed text-pretty text-ink/70 sm:text-xl">
                Send your buyer a payment link. Their money is held safely until the item is in their hands. Then you&apos;re paid at the
                door with one scan.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/sell" className={ctaInk}>
                  Start selling <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href="/courier" className={ctaGhost}>
                  <ScanLine className="size-4" /> I&apos;m a courier
                </Link>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[11.5px] tracking-wide text-ink/60 uppercase">
                {["Google or email login", "Nothing to install", "Refund if not delivered"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check className="size-3.5 text-brand" strokeWidth={3} /> {t}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <div className="relative mx-auto w-full max-w-[24rem] lg:mr-0">
            <Reveal delay={0.25} y={30}>
              <EscrowFlow className="lg:rotate-[1.2deg]" />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="scroll-mt-20">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-5 lg:grid-cols-[1fr_1fr] lg:items-end">
            <Reveal className="flex flex-col gap-4">
              <Eyebrow>How it works</Eyebrow>
              <h2 className="font-display text-[2.9rem] leading-[0.95] tracking-[-0.02em] text-ink sm:text-6xl">
                Three steps. <span className="italic text-brand">No leap of faith.</span>
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="max-w-md text-[17px] text-pretty text-ink/65 lg:justify-self-end">
                No more &ldquo;send me the money first&rdquo;. The money waits in the middle until the buyer has the item.
              </p>
            </Reveal>
          </div>
          <Stagger as="ol" inView className="-mt-4 grid gap-10 sm:grid-cols-3 sm:gap-6">
            <StepCard n="01" title="Seller sends a link" body="Make a payment link in 20 seconds and send it on WhatsApp or Instagram.">
              <div className="flex scale-90 flex-col items-end gap-2">
                <WhatsAppBubble />
              </div>
            </StepCard>
            <StepCard
              n="02"
              title="Buyer pays, money is held"
              body="The buyer logs in with Google or email and pays. Nobody can touch the money yet."
            >
              <div className="flex flex-col items-center gap-2">
                <div className="relative">
                  <VaultSeal state="locked" draw={false} className="w-28 text-ink/50" />
                  <span className="absolute -right-8 -bottom-1">
                    <Stamp className="bg-card text-seal">Held</Stamp>
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-ink tabular-nums">$44.00 locked</span>
              </div>
            </StepCard>
            <StepCard
              n="03"
              title="Check, scan, paid"
              body="The buyer checks the item and shows a QR. One scan pays the seller (and the courier)."
            >
              <div className="flex items-center gap-4">
                <div className="relative w-24 overflow-hidden rounded-xl bg-white p-1.5 shadow-md ring-1 ring-black/5">
                  <MiniQr className="block w-full text-ink" />
                  <span className="animate-scan absolute inset-x-1.5 top-0 h-0.5 rounded-full bg-brand shadow-[0_0_10px_2px_var(--brand)]" />
                </div>
                <div className="flex flex-col gap-1.5 font-mono text-[12px]">
                  {[
                    ["Seller", "39.40"],
                    ["Courier", "4.00"],
                    ["Fee", "0.60"],
                  ].map(([k, v]) => (
                    <span key={k} className="flex items-center gap-1.5 rounded-full bg-lime/60 px-2 py-0.5 text-ink">
                      <Check className="size-3" strokeWidth={3} /> {k} ${v}
                    </span>
                  ))}
                </div>
              </div>
            </StepCard>
          </Stagger>
          <Reveal className="flex items-start gap-3 rounded-2xl bg-card p-4 ring-1 ring-ink/[0.08] sm:items-center">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
              <RotateCcw className="size-4" />
            </span>
            <p className="text-[15px] text-pretty text-ink">
              <span className="font-semibold">Not delivered in time?</span> After the deadline the buyer taps once and gets all the money
              back.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ---------- Protection bento ---------- */}
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pb-20 sm:px-6 lg:pb-28">
        <Reveal className="flex max-w-2xl flex-col gap-4">
          <Eyebrow>Buyer protection</Eyebrow>
          <h2 className="font-display text-[2.9rem] leading-[0.95] tracking-[-0.02em] text-ink sm:text-6xl">
            Your money moves only when <span className="italic text-brand">the item does.</span>
          </h2>
        </Reveal>

        <Stagger inView className="grid gap-4 md:grid-cols-6">
          <StaggerItem className="surface-ink relative isolate flex min-h-[22rem] flex-col justify-between gap-8 overflow-hidden rounded-[2rem] p-7 md:col-span-4 md:row-span-2 md:p-9">
            <Parallax
              className="pointer-events-none absolute -right-36 -bottom-40 -z-10 sm:-right-16 sm:-bottom-24 lg:-bottom-16"
              distance={40}
            >
              <VaultSeal state="locked" className="w-[20rem] text-paper/30 sm:w-[24rem] sm:text-paper/45" />
            </Parallax>
            <div className="flex flex-col gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-lime text-ink">
                <Lock className="size-5" />
              </span>
              <h3 className="font-display text-5xl leading-none sm:text-6xl">Held, not sent.</h3>
              <p className="max-w-[19rem] text-[15px] text-paper/75 sm:max-w-xs">
                The payment waits in a locked account. Not VerityX, not the seller: only the buyer&apos;s QR or the deadline can move it.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <CountUp value={0} from={44} className="font-mono text-5xl font-semibold text-lime sm:text-6xl" duration={2.2} />
              <span className="font-mono text-[11px] tracking-[0.16em] text-paper/55 uppercase">reaches the seller before delivery</span>
            </div>
          </StaggerItem>

          <StaggerItem className="relative flex items-center gap-5 overflow-hidden rounded-[2rem] bg-lime p-6 text-ink md:col-span-2">
            <div className="relative size-20 shrink-0">
              <CountdownRing className="size-full" />
              <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-semibold">72h</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-lg font-semibold tracking-tight">Late? Get it back.</h3>
              <p className="text-sm text-ink/70">Past the deadline, one tap returns all of it.</p>
            </div>
          </StaggerItem>

          <StaggerItem className="paper-card flex flex-col gap-4 p-6 md:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold tracking-tight text-ink">Reputation you can verify</h3>
              <BadgeCheck className="size-5 text-brand" />
            </div>
            <div className="flex items-end gap-3">
              <CountUp value={24} prefix="" decimals={0} className="font-display text-7xl leading-[0.8] text-ink" duration={1.6} />
              <div className="flex flex-col pb-1">
                <span className="text-sm font-semibold text-ink">deliveries completed</span>
                <span className="text-xs text-muted-foreground">example seller</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Every completed delivery is added to the seller&apos;s public record. It can&apos;t be bought or faked.
            </p>
          </StaggerItem>
        </Stagger>
      </section>

      {/* ---------- Atomic settlement receipt ---------- */}
      <section className="border-y border-ink/[0.08] bg-card/50">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <Reveal className="flex flex-col gap-5">
            <Eyebrow>Under the hood · for the curious</Eyebrow>
            <h2 className="font-display text-[2.9rem] leading-[0.95] tracking-[-0.02em] text-ink sm:text-6xl">
              One transaction. <span className="italic text-brand">Three payouts.</span>
            </h2>
            <p className="max-w-md text-[17px] text-pretty text-ink/65">
              The scan signs one Solana transaction that releases the escrow, splits it and records the delivery, all or nothing. Our
              relayer pays the network fee but can&apos;t redirect a cent.
            </p>
            <ul className="flex flex-col gap-2.5 font-mono text-[12.5px] text-ink/75">
              {[
                "Escrow vault owned by a program PDA",
                "Release needs the buyer's delivery-key signature",
                "Destinations pinned to the order's recorded parties",
                "Refund after deadline — callable by anyone",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.1} className="relative mx-auto w-full max-w-sm">
            <div className="relative rotate-[-1.5deg] drop-shadow-[0_24px_40px_color-mix(in_oklch,var(--ink)_22%,transparent)]">
              <div className="perforate-t h-3 bg-card" />
              <div className="flex flex-col gap-4 bg-card px-6 py-5 font-mono text-[13px]">
                <div className="flex items-center justify-between text-[10.5px] tracking-[0.16em] text-muted-foreground uppercase">
                  <span>Settlement receipt</span>
                  <span>devnet</span>
                </div>
                <div className="flex items-baseline justify-between border-b border-dashed border-ink/20 pb-3">
                  <span className="text-ink/70">Escrow released</span>
                  <CountUp value={44} className="font-display text-4xl text-ink" />
                </div>
                <Stagger inView className="flex flex-col gap-2.5">
                  {[
                    ["→ Seller", 39.4],
                    ["→ Courier", 4],
                    ["→ Platform fee", 0.6],
                  ].map(([k, v]) => (
                    <StaggerItem key={k as string} className="flex items-baseline gap-2">
                      <span className="text-ink/80">{k}</span>
                      <span className="flex-1 border-b border-dotted border-ink/25" />
                      <CountUp value={v as number} className="font-semibold text-ink" duration={1} delay={0.3} />
                    </StaggerItem>
                  ))}
                  <StaggerItem className="flex items-baseline gap-2">
                    <span className="text-ink/80">Seller reputation</span>
                    <span className="flex-1 border-b border-dotted border-ink/25" />
                    <span className="font-semibold text-brand">+1</span>
                  </StaggerItem>
                </Stagger>
                <div className="flex items-center justify-between border-t border-dashed border-ink/20 pt-3 text-[11px] text-muted-foreground">
                  <span>1 tx · 1 signature · atomic</span>
                  <Stamp className="text-brand" rotate={-10} delay={0.6}>
                    Paid
                  </Stamp>
                </div>
              </div>
              <div className="perforate-b h-3 bg-card" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <Reveal>
          <div className="surface-ink relative isolate overflow-hidden rounded-[2.25rem] px-7 py-14 sm:px-14 sm:py-20">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex max-w-xl flex-col gap-4">
                <h2 className="font-display text-5xl leading-[0.92] tracking-[-0.02em] sm:text-7xl">
                  Sell to anyone. <span className="text-lime italic">Get paid for sure.</span>
                </h2>
                <p className="text-paper/70 sm:text-lg">Make your first payment link in about 20 seconds.</p>
              </div>
              <Link
                href="/sell"
                className={cn(
                  "press cta-lime inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-full px-8 text-base font-semibold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-lime/50"
                )}
              >
                Create a payment link <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
