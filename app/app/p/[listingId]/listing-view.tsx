import { BadgeCheck, Clock, Lock, PackageCheck, RotateCcw, ShoppingBag } from "lucide-react";
import { Reveal } from "@/components/motion";
import { fmtUsd, shortAddr, usdToBase, type ListingView, type Reputation } from "@/lib/verityx";

function windowText(minutes: number) {
  if (minutes < 60) return `${minutes} minutes`;
  const h = Math.round(minutes / 60);
  if (minutes < 1440) return `${h} ${h === 1 ? "hour" : "hours"}`;
  const d = Math.round(minutes / 1440);
  return `${d} ${d === 1 ? "day" : "days"}`;
}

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
  const within = windowText(listing.deliveryWindowMinutes);

  const steps = [
    { icon: Lock, title: "Your money is held safely", text: "The seller doesn't get paid until you have your order." },
    {
      icon: PackageCheck,
      title: "Check the item, then show your QR",
      text: "After paying you get a QR. Show it only once you're happy with the item.",
    },
    {
      icon: RotateCcw,
      title: "Not delivered? Get it all back",
      text: `If it doesn't arrive within ${within}, tap once for a full refund.`,
    },
  ];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-6 pb-12">
      <Reveal y={16} className="paper-card overflow-hidden">
        {listing.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={listing.imageUrl} alt={listing.title} className="aspect-[4/3] w-full bg-muted object-cover" />
        )}
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start gap-3">
            {!listing.imageUrl && (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime">
                <ShoppingBag className="size-5" />
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-1.5">
              <h1 className="font-display text-[2.2rem] leading-[1] text-balance text-ink">{listing.title}</h1>
              {listing.description && <p className="text-[15px] text-pretty text-muted-foreground">{listing.description}</p>}
            </div>
          </div>
          <dl className="flex flex-col gap-2 text-[15px]">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-muted-foreground">Price</dt>
              <dd className="font-mono text-ink tabular-nums">{fmtUsd(price)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd className="font-mono text-ink tabular-nums">{fmtUsd(fee)}</dd>
            </div>
            <div className="mt-1 flex items-end justify-between border-t border-dashed border-ink/20 pt-3">
              <dt className="font-semibold text-ink">You pay</dt>
              <dd className="font-display text-[2.6rem] leading-none text-ink tabular-nums">{fmtUsd(price + fee)}</dd>
            </div>
          </dl>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink/[0.08] pt-3 text-[13px] text-muted-foreground">
            <span>
              Seller <span className="font-mono text-ink">{shortAddr(listing.sellerAddress)}</span>
            </span>
            <span className="flex items-center gap-1">
              <BadgeCheck className="size-4 text-brand" />
              <span className="font-semibold text-ink tabular-nums">{reputation.delivered}</span>{" "}
              {reputation.delivered === 1 ? "delivery" : "deliveries"} completed
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> Delivers within {within}
            </span>
          </p>
        </div>
      </Reveal>

      <Reveal delay={0.06} className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-ink">How you&apos;re protected</p>
        <ol className="flex flex-col gap-3">
          {steps.map((item) => (
            <li key={item.title} className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-lime">
                <item.icon className="size-4" />
              </span>
              <span className="flex flex-col pt-0.5">
                <span className="text-[15px] leading-snug font-semibold text-ink">{item.title}</span>
                <span className="text-sm text-pretty text-muted-foreground">{item.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </Reveal>

      <Reveal delay={0.1}>{children}</Reveal>
    </main>
  );
}
