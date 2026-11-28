import { APP_URL, isPubkey } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok, readJson } from "@/lib/server/http";
import { fetchConfig } from "@/lib/server/solana";

const MAX_WINDOW_MIN = 30 * 24 * 60;

export async function POST(req: Request) {
  const b = await readJson<{
    sellerAddress?: string;
    title?: string;
    description?: string;
    imageUrl?: string;
    priceUsd?: number | string;
    deliveryFeeUsd?: number | string;
    courierAddress?: string;
    deliveryWindowMinutes?: number | string;
  }>(req);

  if (!isPubkey(b.sellerAddress)) return fail("sellerAddress must be a Solana address");
  const title = (b.title ?? "").trim();
  if (!title || title.length > 120) return fail("title is required (max 120 chars)");
  const price = Number(b.priceUsd);
  const fee = Number(b.deliveryFeeUsd ?? 0);
  if (!(price > 0) || price > 100_000) return fail("price must be between 0 and 100000");
  if (!(fee >= 0) || fee > 10_000) return fail("delivery fee is invalid");
  const windowMin = Math.round(Number(b.deliveryWindowMinutes ?? 4320));
  if (!(windowMin >= 2 && windowMin <= MAX_WINDOW_MIN)) return fail("delivery window must be 2 minutes to 30 days");

  const courier = (b.courierAddress ?? "").trim() || null;
  if (courier && !isPubkey(courier)) return fail("courier address is not a Solana address");
  const config = await fetchConfig();
  const treasury = config.treasury.toBase58();
  if (b.sellerAddress === treasury) return fail("seller address cannot be the platform treasury");
  if (courier && (courier === b.sellerAddress || courier === treasury)) {
    return fail("courier must be different from the seller and the treasury");
  }

  const imageUrl = (b.imageUrl ?? "").trim() || null;
  if (imageUrl && !/^https:\/\//.test(imageUrl)) return fail("image URL must start with https://");

  const listing = await db().insertListing({
    seller_address: b.sellerAddress,
    title,
    description: (b.description ?? "").trim().slice(0, 1000) || null,
    image_url: imageUrl,
    price_usd: Math.round(price * 100) / 100,
    delivery_fee_usd: Math.round(fee * 100) / 100,
    courier_address: courier,
    delivery_window_minutes: windowMin,
  });
  const origin = req.headers.get("origin") || APP_URL;
  return ok({ id: listing.id, url: `${origin}/p/${listing.id}`, listing }, 201);
}
