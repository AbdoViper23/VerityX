import { isUuid } from "@/lib/verityx";
import { db } from "@/lib/server/db";
import { fail, ok, readJson } from "@/lib/server/http";
import { RelayError, clientIp, rateLimit, validateConfirmTx } from "@/lib/server/relay";
import { sendAndConfirm } from "@/lib/server/send";
import { chainErrorMessage, fetchOrder, getRelayer } from "@/lib/server/solana";

/** Validates a courier-signed confirm_delivery tx, adds the relayer (fee payer) signature, sends it. */
export async function POST(req: Request) {
  if (!rateLimit(`relay:${clientIp(req)}`, 10)) return fail("too many requests", 429);
  const b = await readJson<{ orderId?: string; tx?: string }>(req);
  if (!isUuid(b.orderId)) return fail("invalid orderId");
  if (typeof b.tx !== "string" || b.tx.length > 4000) return fail("tx required");

  const o = await fetchOrder(b.orderId);
  if (!o) return fail("order not found", 404);
  if (!("funded" in o.status)) return fail(`order is ${Object.keys(o.status)[0]}, not funded`, 409);

  let tx;
  try {
    tx = await validateConfirmTx(b.orderId, o, b.tx);
  } catch (e) {
    if (e instanceof RelayError) return fail(`rejected: ${e.message}`, 400);
    throw e;
  }

  tx.partialSign(getRelayer());
  try {
    const signature = await sendAndConfirm(tx);
    await db().updateOrder(b.orderId, { status: "delivered", settle_sig: signature });
    return ok({ signature });
  } catch (e) {
    console.error("[relay]", e);
    return fail(`confirm_delivery failed: ${chainErrorMessage(e)}`, 502);
  }
}
