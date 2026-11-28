import { PublicKey } from "@solana/web3.js";
import { isPubkey, isUuid, orderPda, usdToBase, vaultOf } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok, readJson } from "@/lib/server/http";
import { clientIp, rateLimit } from "@/lib/server/relay";
import { chainErrorMessage, fetchConfig, sendCreateOrder } from "@/lib/server/solana";

export async function POST(req: Request) {
  if (!rateLimit(`orders:${clientIp(req)}`, 6)) return fail("too many orders, slow down", 429);
  const b = await readJson<{ listingId?: string; buyerAddress?: string; deliveryPubkey?: string }>(req);
  if (!isUuid(b.listingId)) return fail("invalid listingId");
  if (!isPubkey(b.buyerAddress)) return fail("buyerAddress must be a Solana address");
  if (!isPubkey(b.deliveryPubkey)) return fail("deliveryPubkey must be a public key");

  const listing = await db().getListing(b.listingId);
  if (!listing) return fail("listing not found", 404);
  const config = await fetchConfig();
  const treasury = config.treasury.toBase58();
  if (b.buyerAddress === listing.sellerAddress) return fail("you can't buy from yourself — log in with a different account");
  if (b.buyerAddress === treasury || b.buyerAddress === listing.courierAddress) {
    return fail("this wallet can't be the buyer for this listing");
  }

  const price = usdToBase(listing.priceUsd);
  const courierFee = usdToBase(listing.deliveryFeeUsd);
  const deadline = Math.floor(Date.now() / 1000) + listing.deliveryWindowMinutes * 60;
  const orderId = crypto.randomUUID();

  let sig: string;
  try {
    sig = await sendCreateOrder({
      orderId,
      seller: new PublicKey(listing.sellerAddress),
      buyer: new PublicKey(b.buyerAddress),
      courier: listing.courierAddress ? new PublicKey(listing.courierAddress) : null,
      price,
      courierFee,
      deadline,
      deliveryKey: new PublicKey(b.deliveryPubkey),
    });
  } catch (e) {
    console.error("[create_order]", e);
    return fail(`create_order failed: ${chainErrorMessage(e)}`, 502);
  }

  const pda = orderPda(orderId).toBase58();
  const vault = vaultOf(orderId, config.mint).toBase58();
  const total = price + courierFee;
  await db().insertOrder({
    id: orderId,
    listing_id: listing.id,
    seller_address: listing.sellerAddress,
    buyer_address: b.buyerAddress,
    order_pda: pda,
    vault_ata: vault,
    total_base: total,
    status: "created",
    deadline: new Date(deadline * 1000).toISOString(),
    create_sig: sig,
  });

  return ok(
    { orderId, orderPda: pda, vaultAta: vault, total: String(total), mint: config.mint.toBase58(), deadline, createSig: sig },
    201,
  );
}
