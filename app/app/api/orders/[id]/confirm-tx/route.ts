import { isPubkey, isUuid } from "@/lib/verityx";
import { fail, ok, readJson } from "@/lib/server/http";
import { buildConfirmTx, fetchOrder } from "@/lib/server/solana";

/** Returns an unsigned confirm_delivery tx (fee payer = relayer) for the courier to partial-sign. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/confirm-tx">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const b = await readJson<{ deliveryPubkey?: string }>(req);
  if (!isPubkey(b.deliveryPubkey)) return fail("deliveryPubkey required");
  const o = await fetchOrder(id);
  if (!o) return fail("order not found", 404);
  if (o.deliveryKey.toBase58() !== b.deliveryPubkey) return fail("this QR code does not belong to this order", 403);
  if (!("funded" in o.status)) return fail(`order is ${Object.keys(o.status)[0]}, not funded`, 409);
  return ok({ tx: await buildConfirmTx(id, o) });
}
