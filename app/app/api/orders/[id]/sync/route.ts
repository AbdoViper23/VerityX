import { isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";
import { chainErrorMessage, fetchOrder, getOrderView, sendMarkFunded, vaultBalance } from "@/lib/server/solana";

/** If the vault holds >= total and the order is still Created, the relayer marks it Funded. */
export async function POST(_req: Request, ctx: RouteContext<"/api/orders/[id]/sync">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const o = await fetchOrder(id);
  if (!o) return fail("order not found", 404);

  let fundSig: string | null = null;
  if ("created" in o.status) {
    const bal = await vaultBalance(id, o.mint);
    if (bal !== null && bal >= BigInt(o.total.toString())) {
      try {
        fundSig = await sendMarkFunded(id, o);
        await db().updateOrder(id, { status: "funded", fund_sig: fundSig });
      } catch (e) {
        // A concurrent sync may have funded it first; re-read below.
        console.error("[mark_funded]", chainErrorMessage(e));
      }
    }
  }
  const order = await getOrderView(id);
  if (order && order.status !== "created") {
    const mirror = await db().getOrder(id);
    if (mirror && mirror.status !== order.status) await db().updateOrder(id, { status: order.status });
  }
  return ok({ order, fundSig });
}
