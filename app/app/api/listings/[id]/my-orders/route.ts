import { isPubkey, isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";
import { getOrderView } from "@/lib/server/solana";

/**
 * GET /api/listings/:id/my-orders?buyer=<address> — this buyer's orders for this link, with live
 * on-chain status, so the payment page can say "you already paid" instead of offering to pay again.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/listings/[id]/my-orders">) {
  const { id } = await ctx.params;
  const buyer = new URL(req.url).searchParams.get("buyer");
  if (!isUuid(id)) return fail("invalid listing id", 404);
  if (!isPubkey(buyer)) return fail("buyer must be a Solana address");
  const mirrors = await db().listOrdersByBuyerForListing(buyer, id);
  const orders = await Promise.all(
    mirrors.slice(0, 5).map(async (m) => {
      const v = await getOrderView(m.id).catch(() => null);
      return { id: m.id, status: v?.status ?? m.status, total: m.totalBase, createdAt: m.createdAt };
    }),
  );
  return ok({ orders });
}
