import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { ReputationBadge } from "@/components/status";
import { Card, CardContent } from "@/components/ui/card";
import { fmtUsd, isUuid, shortAddr, usdToBase } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fetchReputation } from "@/lib/server/solana";
import CheckoutClient from "./checkout-client";

async function load(listingId: string) {
  if (!isUuid(listingId)) return null;
  const listing = await db().getListing(listingId);
  if (!listing) return null;
  const reputation = await fetchReputation(listing.sellerAddress).catch(() => ({
    delivered: 0,
    refunded: 0,
    cancelled: 0,
    volume: "0",
  }));
  return { listing, reputation };
}

export async function generateMetadata(props: PageProps<"/p/[listingId]">): Promise<Metadata> {
  const { listingId } = await props.params;
  const data = await load(listingId);
  if (!data) return { title: "VerityX" };
  const { listing } = data;
  const total = (listing.priceUsd + listing.deliveryFeeUsd).toFixed(2);
  const title = `${listing.title} — $${total} · Protected by VerityX`;
  const description = "Pay safely: your money is held in escrow and released only when you receive your order.";
  return {
    title,
    description,
    openGraph: { title, description, images: listing.imageUrl ? [{ url: listing.imageUrl }] : undefined },
    twitter: { card: listing.imageUrl ? "summary_large_image" : "summary", title, description },
  };
}

export default async function ListingPage(props: PageProps<"/p/[listingId]">) {
  const { listingId } = await props.params;
  const data = await load(listingId);
  if (!data) notFound();
  const { listing, reputation } = data;
  const price = usdToBase(listing.priceUsd);
  const fee = usdToBase(listing.deliveryFeeUsd);

  const protections = [
    { icon: Lock, text: "Your payment is locked in an escrow — not sent to the seller." },
    { icon: PackageCheck, text: "Check your item at the door, then show your QR to the courier." },
    { icon: RotateCcw, text: "Not delivered in time? Get your money back with one tap." },
  ];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-5 pb-10">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand uppercase">
        <ShieldCheck className="size-4" /> Protected checkout
      </p>

      <Card className="gap-0 overflow-hidden rounded-2xl pt-0 pb-0">
        {listing.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={listing.imageUrl} alt={listing.title} className="aspect-[4/3] w-full bg-muted object-cover" />
        ) : (
          <div className="flex aspect-[5/2] w-full items-center justify-center bg-dots bg-muted/60 text-muted-foreground">
            <ShoppingBag className="size-10" />
          </div>
        )}
        <CardContent className="flex flex-col gap-4 px-5 py-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl leading-snug font-semibold tracking-tight text-balance">{listing.title}</h1>
            {listing.description && <p className="text-sm text-pretty text-muted-foreground">{listing.description}</p>}
          </div>
          <dl className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Price</dt>
              <dd className="tabular-nums">{fmtUsd(price)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd className="tabular-nums">{fmtUsd(fee)}</dd>
            </div>
            <div className="mt-1 flex items-baseline justify-between border-t border-dashed pt-2.5">
              <dt className="font-medium">Total</dt>
              <dd className="text-2xl font-semibold tracking-tight tabular-nums">{fmtUsd(price + fee)}</dd>
            </div>
          </dl>
        </CardContent>
        <div className="flex items-start gap-3 border-t bg-card px-5 py-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Store className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-xs text-muted-foreground">
              Sold by <span className="font-mono">{shortAddr(listing.sellerAddress)}</span>
            </p>
            <ReputationBadge r={reputation} />
          </div>
        </div>
      </Card>

      <section className="flex flex-col gap-3 rounded-2xl border border-brand/15 bg-accent/50 p-5">
        <p className="flex items-center gap-2 font-semibold text-accent-foreground">
          <ShieldCheck className="size-5" /> How your money is protected
        </p>
        <ul className="flex flex-col gap-3 text-sm">
          {protections.map((item) => (
            <li key={item.text} className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-brand shadow-xs">
                <item.icon className="size-4" />
              </span>
              <span className="pt-1 text-pretty">{item.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <CheckoutClient listingId={listing.id} totalBase={price + fee} />
    </main>
  );
}
