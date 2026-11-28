import { isPubkey, isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok, readJson } from "@/lib/server/http";
import { chainErrorMessage, fetchOrder, sendCancel } from "@/lib/server/solana";

/**
 * Seller cancel. MVP auth: trusts the sellerAddress sent by a logged-in Pollar client
 * (known limitation, see README). Funds can only go back to the recorded buyer.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/cancel">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const b = await readJson<{ sellerAddress?: string }>(req);
  if (!isPubkey(b.sellerAddress)) return fail("sellerAddress required");
  const o = await fetchOrder(id);
  if (!o) return fail("order not found", 404);
  if (o.seller.toBase58() !== b.sellerAddress) return fail("only the seller can cancel this order", 403);
  if (!("created" in o.status || "funded" in o.status)) return fail(`order is already ${Object.keys(o.status)[0]}`, 409);
  try {
    const signature = await sendCancel(id, o);
    await db().updateOrder(id, { status: "cancelled", settle_sig: signature });
    return ok({ signature });
  } catch (e) {
    console.error("[cancel]", e);
    return fail(`cancel failed: ${chainErrorMessage(e)}`, 502);
  }
}
