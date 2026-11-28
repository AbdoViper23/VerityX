import "server-only";
// /api/relay validation (docs/05_APP_SPEC.md §5). The relayer co-signs ONLY a confirm_delivery
// transaction that is byte-identical (program, accounts, data) to the one the server derives for
// this order, with the relayer as fee payer and a valid delivery-key signature already present.
import { ComputeBudgetProgram, Transaction } from "@solana/web3.js";
import { PROGRAM_ID } from "@/lib/verityx";
import { buildConfirmIx, getRelayer, type RawOrder } from "@/lib/server/solana";

export class RelayError extends Error {}

const MAX_CU_LIMIT = 400_000;
const SET_CU_LIMIT = 2; // ComputeBudgetInstruction::SetComputeUnitLimit discriminator

export async function validateConfirmTx(orderId: string, order: RawOrder, b64: string): Promise<Transaction> {
  let tx: Transaction;
  try {
    tx = Transaction.from(Buffer.from(b64, "base64"));
  } catch {
    throw new RelayError("tx is not a valid serialized legacy transaction");
  }
  const relayer = getRelayer().publicKey;

  // 1. fee payer = relayer, and the relayer has not signed yet (we sign last)
  if (!tx.feePayer?.equals(relayer)) throw new RelayError("fee payer must be the relayer");
  if (!tx.recentBlockhash) throw new RelayError("missing recent blockhash");

  // 2. exactly two signers: relayer (empty slot) + the order's delivery key (signed)
  if (tx.signatures.length !== 2) throw new RelayError("unexpected signer set");
  const relayerSig = tx.signatures.find((s) => s.publicKey.equals(relayer));
  const deliverySig = tx.signatures.find((s) => s.publicKey.equals(order.deliveryKey));
  if (!relayerSig || !deliverySig) throw new RelayError("signers must be relayer + delivery key");
  if (relayerSig.signature !== null) throw new RelayError("relayer slot must be empty");
  if (deliverySig.signature === null) throw new RelayError("missing delivery key signature");
  if (!tx.verifySignatures(false)) throw new RelayError("invalid signature");

  // 3. instructions: optional SetComputeUnitLimit (capped; no priority fee) + exactly one verityx ix
  const verityxIxs = [];
  for (const ix of tx.instructions) {
    if (ix.programId.equals(ComputeBudgetProgram.programId)) {
      if (ix.data[0] !== SET_CU_LIMIT || ix.data.length !== 5) throw new RelayError("only SetComputeUnitLimit is allowed");
      if (ix.data.readUInt32LE(1) > MAX_CU_LIMIT) throw new RelayError("compute limit too high");
      continue;
    }
    if (!ix.programId.equals(PROGRAM_ID)) throw new RelayError(`unexpected program ${ix.programId.toBase58()}`);
    verityxIxs.push(ix);
  }
  if (verityxIxs.length !== 1) throw new RelayError("expected exactly one verityx instruction");

  // 4. the verityx ix must equal the server-derived confirm_delivery ix (data + account list).
  //    Signer/writable flags are merged at message level, so compare keys by address and order.
  const expected = await buildConfirmIx(orderId, order);
  const got = verityxIxs[0];
  if (!Buffer.from(got.data).equals(Buffer.from(expected.data))) throw new RelayError("instruction data mismatch");
  if (got.keys.length !== expected.keys.length) throw new RelayError("account list length mismatch");
  got.keys.forEach((k, i) => {
    if (!k.pubkey.equals(expected.keys[i].pubkey)) {
      throw new RelayError(`account #${i} mismatch (expected ${expected.keys[i].pubkey.toBase58()})`);
    }
    if (expected.keys[i].isWritable && !k.isWritable) throw new RelayError(`account #${i} must be writable`);
  });
  return tx;
}

// Simple in-memory rate limit (per server instance) — enough for a hackathon.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max = 10, windowMs = 60_000): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length <= max;
}

export const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
