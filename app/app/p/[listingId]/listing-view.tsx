import { Lock, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { Eyebrow } from "@/components/site-chrome";
import { ReputationBadge } from "@/components/status";
import { Guilloche, Reveal, Stagger, StaggerItem } from "@/components/motion";
import { fmtUsd, shortAddr, usdToBase, type ListingView, type Reputation } from "@/lib/verityx";

const protections = [
  { icon: Lock, title: "Locked, not sent", text: "Your payment sits in an escrow — the seller can't touch it yet." },
  { icon: PackageCheck, title: "You release it", text: "Check your item at the door, then show your QR to the courier." },
  { icon: RotateCcw, title: "Late? Money back", text: "Not delivered in time? Get a full refund with one tap." },
];

/** Product + price + seller + protection summary for the checkout page. `children` is the pay area. */
export function ListingSummary({
  listing,
  reputation,
  children,
}: {
  listing: ListingView;
  reputation: Reputation;
  children: React.ReactNode;
}) {
  const price = usdToBase(listing.priceUsd);
  const fee = usdToBase(listing.deliveryFeeUsd);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-6 pb-12">
      <Reveal y={8} className="flex items-center justify-between">
        <Eyebrow>Protected checkout</Eyebrow>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-lime uppercase">
          <ShieldCheck className="size-3.5" /> Escrow
        </span>
      </Reveal>

      <Reveal y={20} className="flex flex-col">
        <div className="relative overflow-hidden rounded-t-[1.75rem] bg-card ring-1 ring-ink/[0.07]">
          {listing.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={listing.imageUrl} alt={listing.title} className="aspect-[4/3] w-full bg-muted object-cover" />
          ) : (
            <div className="surface-ink relative isolate flex aspect-[16/9] w-full items-center justify-center overflow-hidden">
              <Guilloche className="absolute -z-10 size-[150%] text-paper/15" />
              <span className="flex size-16 items-center justify-center rounded-2xl bg-paper/10 text-paper ring-1 ring-paper/20 backdrop-blur">
                <ShoppingBag className="size-7" />
              </span>
            </div>
          )}
        </div>
        <div className="perforate-b flex flex-col gap-5 bg-card px-5 pt-5 pb-8 ring-1 ring-ink/[0.07]">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[2.3rem] leading-[1] text-balance text-ink">{listing.title}</h1>
            {listing.description && <p className="text-[15px] text-pretty text-muted-foreground">{listing.description}</p>}
          </div>
          <dl className="flex flex-col gap-2 font-mono text-[13px]">
            <div className="flex items-baseline gap-2">
              <dt className="text-muted-foreground">Price</dt>
              <span aria-hidden className="flex-1 border-b border-dotted border-ink/20" />
              <dd className="text-ink tabular-nums">{fmtUsd(price)}</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-muted-foreground">Delivery</dt>
              <span aria-hidden className="flex-1 border-b border-dotted border-ink/20" />
              <dd className="text-ink tabular-nums">{fmtUsd(fee)}</dd>
            </div>
            <div className="mt-2 flex items-end justify-between border-t border-dashed border-ink/20 pt-3">
              <dt className="text-[11px] tracking-[0.16em] text-ink uppercase">Total</dt>
              <dd className="font-display text-[2.75rem] leading-none text-ink tabular-nums">{fmtUsd(price + fee)}</dd>
            </div>
          </dl>
        </div>
      </Reveal>

      <Reveal delay={0.08} className="paper-card flex items-start gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-paper text-ink ring-1 ring-ink/10">
          <Store className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-2.5">
          <p className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
            Sold by <span className="text-ink">{shortAddr(listing.sellerAddress)}</span>
          </p>
          <ReputationBadge r={reputation} />
        </div>
      </Reveal>

      <Reveal delay={0.12} className="paper-card relative isolate overflow-hidden p-5">
        <Guilloche className="pointer-events-none absolute -right-24 -bottom-24 -z-10 size-64 text-ink/[0.07]" />
        <p className="font-display text-[1.75rem] leading-none text-ink">How your money is protected</p>
        <Stagger as="ol" inView className="mt-5 flex flex-col gap-4">
          {protections.map((item, i) => (
            <StaggerItem as="li" key={item.title} className="relative flex gap-3.5">
              {i < protections.length - 1 && <span aria-hidden className="absolute top-10 bottom-[-0.75rem] left-[19px] w-px bg-ink/15" />}
              <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-lime">
                <item.icon className="size-4.5" />
              </span>
              <span className="flex flex-col gap-0.5 pt-0.5">
                <span className="text-[15px] font-semibold text-ink">{item.title}</span>
                <span className="text-sm text-pretty text-muted-foreground">{item.text}</span>
              </span>
            </StaggerItem>
          ))}
        </Stagger>
      </Reveal>

      <Reveal delay={0.16}>{children}</Reveal>
    </main>
  );
}
