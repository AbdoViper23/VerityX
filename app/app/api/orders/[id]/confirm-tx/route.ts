import { PublicKey } from "@solana/web3.js";
import { isPubkey, isUuid } from "@/lib/verityx";
import { fail, ok, readJson } from "@/lib/server/http";
import { buildConfirmTx, fetchOrder } from "@/lib/server/solana";

/**
 * Returns an unsigned confirm_delivery tx for the courier to partial-sign with the QR delivery key.
 * - web courier: fee payer = relayer; the courier then posts it to /api/relay for co-signing.
 * - native courier app: pass `feePayer` = the courier's MWA wallet; the wallet signs and sends it
 *   itself (the relayer never signs it, so /api/relay protections are unaffected).
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/confirm-tx">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const b = await readJson<{ deliveryPubkey?: string; feePayer?: string }>(req);
  if (!isPubkey(b.deliveryPubkey)) return fail("deliveryPubkey required");
  if (b.feePayer !== undefined && !isPubkey(b.feePayer)) return fail("feePayer must be a Solana address");
  const o = await fetchOrder(id);
  if (!o) return fail("order not found", 404);
  if (o.deliveryKey.toBase58() !== b.deliveryPubkey) return fail("this QR code does not belong to this order", 403);
  if (!("funded" in o.status)) return fail(`order is ${Object.keys(o.status)[0]}, not funded`, 409);
  const feePayer = b.feePayer ? new PublicKey(b.feePayer) : undefined;
  return ok({ tx: await buildConfirmTx(id, o, feePayer) });
}
