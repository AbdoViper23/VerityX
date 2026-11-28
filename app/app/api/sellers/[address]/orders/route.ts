import { isPubkey } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";
import { fetchReputation } from "@/lib/server/solana";

export async function GET(_req: Request, ctx: RouteContext<"/api/sellers/[address]/orders">) {
  const { address } = await ctx.params;
  if (!isPubkey(address)) return fail("invalid address", 404);
  const [orders, listings, reputation] = await Promise.all([
    db().listOrdersBySeller(address),
    db().listListingsBySeller(address),
    fetchReputation(address),
  ]);
  return ok({ orders, listings, reputation });
}
