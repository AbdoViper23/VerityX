import "server-only";
import type { Transaction } from "@solana/web3.js";
import { getConnection } from "@/lib/server/solana";

/** Broadcast a fully-signed tx and wait (max ~60s) for `confirmed`; throws with the on-chain error. */
export async function sendAndConfirm(tx: Transaction): Promise<string> {
  const conn = getConnection();
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 5 });
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    const { value } = await conn.getSignatureStatuses([sig]);
    const st = value[0];
    if (st?.err) throw Object.assign(new Error(`transaction failed: ${JSON.stringify(st.err)}`), { signature: sig });
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) return sig;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw Object.assign(new Error("transaction not confirmed in 60s"), { signature: sig });
}
