// End-to-end check of the golden path against a running app (real devnet transactions).
// The buyer payment is a plain USDC transfer from a local dev buyer keypair to the order vault —
// exactly what Pollar's sendPayment does for a logged-in buyer.
// Usage: BASE=http://localhost:3001 npx tsx scripts/e2e-api.ts
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import {
  createTransferCheckedInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import bs58 from "bs58";
import { fetch as undiciFetch } from "undici";
import { loadKeypair, makeConnection, rpcDispatcher } from "./lib";

const BASE = process.env.BASE || "http://localhost:3001";
const MINT = new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const conn = makeConnection();
const buyer = loadKeypair("~/.config/solana/verityx-dev-buyer.json");
const seller = loadKeypair("~/.config/solana/verityx-dev-seller.json").publicKey;
const courier = loadKeypair("~/.config/solana/verityx-dev-courier.json").publicKey;
const TREASURY = new PublicKey(process.env.TREASURY_PUBKEY || "8AR9jzUWJHmkuKLMscKAuZxpP4pMHfUquDkTvomtGvbe");
const tx = (s: string) => `https://explorer.solana.com/tx/${s}?cluster=devnet`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const links: Record<string, string> = {};

async function api(path: string, body?: unknown) {
  // Keep-alive pool + retry ONLY on connect timeouts (request never reached the server, so a
  // POST can't be applied twice).
  let res;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await undiciFetch(`${BASE}${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        dispatcher: rpcDispatcher,
      });
      break;
    } catch (e) {
      const code = (e as { cause?: { code?: string } }).cause?.code;
      if (code !== "UND_ERR_CONNECT_TIMEOUT" || attempt >= 4) throw e;
      await sleep(1500);
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function must(path: string, body?: unknown): Promise<any> {
  const r = await api(path, body);
  if (r.status >= 300) throw new Error(`${path} → ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}
/** Token balance; 0 only when the ATA truly doesn't exist. RPC errors (429/network) are retried, never read as 0. */
async function usdc(owner: PublicKey): Promise<number> {
  const ata = getAssociatedTokenAddressSync(MINT, owner, true);
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return Number((await getAccount(conn, ata, "confirmed")).amount);
    } catch (e) {
      const name = (e as Error).name;
      if (name === "TokenAccountNotFoundError" || name === "TokenInvalidAccountOwnerError") return 0;
      await sleep(1500 * (attempt + 1));
    }
  }
  throw new Error(`could not read USDC balance of ${owner.toBase58()}`);
}
function expect(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

async function payVault(orderPda: string, amount: number) {
  const from = getAssociatedTokenAddressSync(MINT, buyer.publicKey);
  const to = getAssociatedTokenAddressSync(MINT, new PublicKey(orderPda), true);
  // The public RPC is load-balanced and sometimes reports "Blockhash not found": retry with a fresh one.
  for (let attempt = 0; ; attempt++) {
    try {
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
      const t = new Transaction({ feePayer: buyer.publicKey, blockhash, lastValidBlockHeight }).add(
        createTransferCheckedInstruction(from, MINT, to, buyer.publicKey, amount, 6),
      );
      t.sign(buyer);
      const sig = await conn.sendRawTransaction(t.serialize(), { maxRetries: 5 });
      // Poll over HTTP (WebSocket confirmations are flaky on this network).
      for (let i = 0; i < 60; i++) {
        await sleep(1500);
        const st = (await conn.getSignatureStatuses([sig])).value[0];
        if (st?.err) throw new Error(`payment failed: ${JSON.stringify(st.err)}`);
        if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") return sig;
        if (i % 3 === 2) await conn.sendRawTransaction(t.serialize(), { skipPreflight: true, maxRetries: 0 }).catch(() => {});
        if ((await conn.getBlockHeight("confirmed")) > lastValidBlockHeight) throw new Error("payment blockhash expired");
      }
      throw new Error("payment not confirmed in 90s");
    } catch (e) {
      if (attempt >= 4) throw e;
      console.log(`  (payment retry ${attempt + 1}: ${(e as Error).message.split("\n")[0]})`);
      await sleep(2000);
    }
  }
}

async function newOrder(listingId: string) {
  const kp = Keypair.generate();
  const o = await must("/api/orders", { listingId, buyerAddress: buyer.publicKey.toBase58(), deliveryPubkey: kp.publicKey.toBase58() });
  return { ...o, kp };
}

async function waitFunded(orderId: string) {
  for (let i = 0; i < 30; i++) {
    const { order } = await must(`/api/orders/${orderId}/sync`, {});
    if (order.status === "funded") return;
    await sleep(2000);
  }
  throw new Error("not funded");
}

async function main() {
  console.log("BASE", BASE, "· buyer", buyer.publicKey.toBase58());
  const listingA = await must("/api/listings", {
    sellerAddress: seller.toBase58(),
    title: "E2E sneakers",
    priceUsd: 1,
    deliveryFeeUsd: 0.2,
    courierAddress: courier.toBase58(),
    deliveryWindowMinutes: 60,
  });
  const listingB = await must("/api/listings", {
    sellerAddress: seller.toBase58(),
    title: "E2E expiring order",
    priceUsd: 0.5,
    deliveryFeeUsd: 0,
    deliveryWindowMinutes: 2,
  });
  console.log("listing links:", listingA.url, listingB.url);

  // validation
  expect((await api("/api/orders", { listingId: listingA.id, buyerAddress: seller.toBase58(), deliveryPubkey: Keypair.generate().publicKey.toBase58() })).status === 400, "seller can't buy own listing");

  const A = await newOrder(listingA.id);
  links.create = tx(A.createSig);
  console.log("order A", A.orderId, "total", A.total);
  expect((await api(`/api/orders/${A.orderId}/confirm-tx`, { deliveryPubkey: A.kp.publicKey.toBase58() })).status === 409, "confirm-tx refused before funding");

  const B = await newOrder(listingB.id);
  console.log("order B (2-min deadline)", B.orderId);
  const early = await api(`/api/orders/${B.orderId}/refund`, {});
  expect(early.status === 409, "refund refused before deadline");

  const bal = await usdc(buyer.publicKey);
  const need = Number(A.total) + Number(B.total);
  if (bal < need) {
    console.log(`\n!! dev buyer has ${bal / 1e6} USDC, needs ${need / 1e6}. Fund it at https://faucet.circle.com (Solana Devnet).`);
    console.log("   Skipping fund/confirm; running the unfunded refund path only.");
  } else {
    const sellerBefore = await usdc(seller);
    const courierBefore = await usdc(courier);
    const treasuryBefore = await usdc(TREASURY);

    // fund A (buyer → order PDA's vault ATA) and B
    links.payment = tx(await payVault(A.orderPda, Number(A.total)));
    await waitFunded(A.orderId);
    links.fund = tx((await must(`/api/orders/${A.orderId}`)).sigs.fund);
    expect(true, "order A funded (mark_funded)");
    await payVault(B.orderPda, Number(B.total));
    await waitFunded(B.orderId);

    // relay must reject tampered transactions
    const { tx: unsigned } = await must(`/api/orders/${A.orderId}/confirm-tx`, { deliveryPubkey: A.kp.publicKey.toBase58() });
    const noSig = Transaction.from(Buffer.from(unsigned, "base64"));
    const r1 = await api("/api/relay", { orderId: A.orderId, tx: noSig.serialize({ requireAllSignatures: false }).toString("base64") });
    expect(r1.status === 400, `relay rejects tx without delivery signature (${r1.data.error})`);

    const fee = Transaction.from(Buffer.from(unsigned, "base64"));
    fee.instructions.unshift(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 10_000_000 }));
    fee.signatures = [];
    fee.feePayer = Transaction.from(Buffer.from(unsigned, "base64")).feePayer;
    fee.partialSign(A.kp);
    const r2 = await api("/api/relay", { orderId: A.orderId, tx: fee.serialize({ requireAllSignatures: false }).toString("base64") });
    expect(r2.status === 400, `relay rejects priority-fee drain (${r2.data.error})`);

    const swapped = Transaction.from(Buffer.from(unsigned, "base64"));
    const ix = swapped.instructions.find((i) => !i.programId.equals(ComputeBudgetProgram.programId))!;
    const sellerTokenIdx = 10; // seller_token in the IDL account order
    ix.keys[sellerTokenIdx] = { ...ix.keys[sellerTokenIdx], pubkey: getAssociatedTokenAddressSync(MINT, buyer.publicKey) };
    swapped.signatures = [];
    swapped.partialSign(A.kp);
    const r3 = await api("/api/relay", { orderId: A.orderId, tx: swapped.serialize({ requireAllSignatures: false }).toString("base64") });
    expect(r3.status === 400, `relay rejects a redirected payout account (${r3.data.error})`);

    // happy path: courier partial-signs with the delivery key from the QR
    const qrSecret = bs58.encode(A.kp.secretKey);
    const deliveryKp = Keypair.fromSecretKey(bs58.decode(qrSecret));
    const good = Transaction.from(Buffer.from(unsigned, "base64"));
    good.partialSign(deliveryKp);
    const { signature } = await must("/api/relay", { orderId: A.orderId, tx: good.serialize({ requireAllSignatures: false }).toString("base64") });
    links.confirm = tx(signature);
    const { order: a2 } = await must(`/api/orders/${A.orderId}`);
    expect(a2.status === "delivered", "order A delivered");
    expect((await usdc(seller)) - sellerBefore === 985_000, "seller +0.985 USDC (price − 1.5%)");
    expect((await usdc(courier)) - courierBefore === 200_000, "courier +0.20 USDC");
    expect((await usdc(TREASURY)) - treasuryBefore === 15_000, "treasury +0.015 USDC");
  }

  // refund path: B expires after 2 minutes
  const buyerBefore = await usdc(buyer.publicKey);
  const wait = B.deadline * 1000 - Date.now() + 5000;
  console.log(`waiting ${Math.ceil(wait / 1000)}s for order B's deadline…`);
  await sleep(Math.max(0, wait));
  const { signature: refundSig } = await must(`/api/orders/${B.orderId}/refund`, {});
  links.refund = tx(refundSig);
  const { order: b2 } = await must(`/api/orders/${B.orderId}`);
  expect(b2.status === "refunded", "order B refunded");
  if (bal >= need) expect((await usdc(buyer.publicKey)) - buyerBefore === Number(B.total), "buyer got B's total back");

  console.log("\nExplorer links:");
  for (const [k, v] of Object.entries(links)) console.log(`  ${k.padEnd(8)} ${v}`);
}

main().catch((e) => {
  console.error("\nE2E FAILED:", e);
  console.log("links so far:", links);
  process.exit(1);
});
