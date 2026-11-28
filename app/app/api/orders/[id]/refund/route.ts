import { isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";
import { clientIp, rateLimit } from "@/lib/server/relay";
import { chainErrorMessage, fetchOrder, sendRefund } from "@/lib/server/solana";

/** After the deadline anyone may refund; the relayer pays the fee so the buyer needs no SOL. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/refund">) {
  if (!rateLimit(`refund:${clientIp(req)}`, 10)) return fail("too many requests", 429);
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const o = await fetchOrder(id);
  if (!o) return fail("order not found", 404);
  if (!("created" in o.status || "funded" in o.status)) return fail(`order is already ${Object.keys(o.status)[0]}`, 409);
  const now = Math.floor(Date.now() / 1000);
  if (now <= o.deadline.toNumber()) return fail("refund is available after the deadline", 409);
  try {
    const signature = await sendRefund(id, o);
    await db().updateOrder(id, { status: "refunded", settle_sig: signature });
    return ok({ signature });
  } catch (e) {
    console.error("[refund]", e);
    return fail(`refund failed: ${chainErrorMessage(e)}`, 502);
  }
}
