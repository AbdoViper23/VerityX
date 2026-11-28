import { isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";
import { getOrderView } from "@/lib/server/solana";

export async function GET(_req: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const [order, mirror] = await Promise.all([getOrderView(id), db().getOrder(id)]);
  if (!order) return fail("order not found", 404);
  const listing = mirror?.listingId ? await db().getListing(mirror.listingId) : null;
  return ok({
    order,
    listing,
    sigs: { create: mirror?.createSig ?? null, fund: mirror?.fundSig ?? null, settle: mirror?.settleSig ?? null },
  });
}
