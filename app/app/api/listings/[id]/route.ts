import { isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";
import { fetchReputation } from "@/lib/server/solana";

export async function GET(_req: Request, ctx: RouteContext<"/api/listings/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid listing id", 404);
  const listing = await db().getListing(id);
  if (!listing) return fail("listing not found", 404);
  const reputation = await fetchReputation(listing.sellerAddress);
  return ok({ listing, reputation });
}
