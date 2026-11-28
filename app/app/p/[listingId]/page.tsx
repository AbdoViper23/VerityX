import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isUuid, usdToBase } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fetchReputation } from "@/lib/server/solana";
import CheckoutClient from "./checkout-client";
import { ListingSummary } from "./listing-view";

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
    <ListingSummary listing={listing} reputation={reputation}>
      <CheckoutClient listingId={listing.id} totalBase={price + fee} />
    </ListingSummary>
  );
}
