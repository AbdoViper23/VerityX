import { PROGRAM_ID, isUuid, orderPda } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok, readJson } from "@/lib/server/http";
import {
  chainErrorMessage,
  fetchOrder,
  getConnection,
  getOrderView,
  sendMarkFunded,
  vaultBalance,
} from "@/lib/server/solana";

const SIG_RE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

/** True if `sig` is a successful tx that invoked our program and touched this order's PDA. */
async function isSettlementOf(sig: string, orderId: string): Promise<boolean> {
  const tx = await getConnection().getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
  if (!tx || tx.meta?.err) return false;
  const keys = tx.transaction.message.getAccountKeys().staticAccountKeys;
  return keys.some((k) => k.equals(orderPda(orderId))) && keys.some((k) => k.equals(PROGRAM_ID));
}

/**
 * If the vault holds >= total and the order is still Created, the relayer marks it Funded.
 * Optional body `{ settleSig }`: the native courier app reports its own confirm_delivery signature;
 * it is recorded only after verifying on-chain that it settled this order.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/sync">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail("invalid order id", 404);
  const b = await readJson<{ settleSig?: string }>(req);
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
    if (mirror) {
      const patch: { status?: typeof order.status; settle_sig?: string } = {};
      if (mirror.status !== order.status) patch.status = order.status;
      if (
        !mirror.settleSig &&
        order.status === "delivered" &&
        typeof b.settleSig === "string" &&
        SIG_RE.test(b.settleSig) &&
        (await isSettlementOf(b.settleSig, id).catch(() => false))
      ) {
        patch.settle_sig = b.settleSig;
      }
      if (Object.keys(patch).length) await db().updateOrder(id, patch);
    }
  }
  return ok({ order, fundSig });
}
