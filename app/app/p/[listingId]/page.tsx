import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock, PackageCheck, RotateCcw } from "lucide-react";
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

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <Card className="overflow-hidden pt-0">
        {listing.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={listing.imageUrl} alt={listing.title} className="aspect-square w-full object-cover" />
        )}
        <CardContent className="flex flex-col gap-3 pt-4">
          <h1 className="text-xl font-semibold">{listing.title}</h1>
          {listing.description && <p className="text-sm text-muted-foreground">{listing.description}</p>}
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Price</dt>
            <dd className="text-right">{fmtUsd(price)}</dd>
            <dt className="text-muted-foreground">Delivery</dt>
            <dd className="text-right">{fmtUsd(fee)}</dd>
            <dt className="font-medium">Total</dt>
            <dd className="text-right text-lg font-semibold">{fmtUsd(price + fee)}</dd>
          </dl>
          <div className="rounded-lg bg-muted p-3">
            <p className="text-xs text-muted-foreground">Seller {shortAddr(listing.sellerAddress)}</p>
            <ReputationBadge r={reputation} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p className="font-medium">How your money is protected</p>
          <p className="flex gap-2">
            <Lock className="size-4 shrink-0 text-emerald-700" /> Your payment is locked in an escrow — not sent to the seller.
          </p>
          <p className="flex gap-2">
            <PackageCheck className="size-4 shrink-0 text-emerald-700" /> Check your item at the door, then show your QR to the courier.
          </p>
          <p className="flex gap-2">
            <RotateCcw className="size-4 shrink-0 text-emerald-700" /> Not delivered in time? Get your money back with one tap.
          </p>
        </CardContent>
      </Card>

      <CheckoutClient listingId={listing.id} totalBase={price + fee} />
    </main>
  );
}
