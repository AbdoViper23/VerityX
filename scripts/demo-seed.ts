// Seeds a real demo order on production for screen recording (real devnet transactions).
// Creates a listing for the demo bag, an order for the dev buyer, pays the vault with a USDC
// transfer from the dev buyer, waits until Funded, and writes what the recorder needs.
// Usage: npx tsx scripts/demo-seed.ts <out.json> [windowMinutes=4320]
import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import bs58 from "bs58";
import { writeFileSync } from "fs";
import { loadKeypair, makeConnection } from "./lib";

const BASE = process.env.BASE || "https://verityx-protocol.vercel.app";
const MINT = new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const out = process.argv[2];
const windowMinutes = Number(process.argv[3] ?? 4320);
if (!out) throw new Error("usage: demo-seed.ts <out.json> [windowMinutes]");

const conn: Connection = makeConnection();
const buyer = loadKeypair("~/.config/solana/verityx-dev-buyer.json");
const seller = loadKeypair(process.env.SELLER_KEYPAIR || "~/.config/solana/verityx-dev-seller.json").publicKey;
const courier = loadKeypair("~/.config/solana/verityx-dev-courier.json").publicKey;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function api(path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}

async function pay(orderPda: string, amount: number) {
  const from = getAssociatedTokenAddressSync(MINT, buyer.publicKey);
  const to = getAssociatedTokenAddressSync(MINT, new PublicKey(orderPda), true);
  for (let attempt = 0; ; attempt++) {
    try {
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
      const t = new Transaction({ feePayer: buyer.publicKey, blockhash, lastValidBlockHeight }).add(
        createTransferCheckedInstruction(from, MINT, to, buyer.publicKey, amount, 6),
      );
      t.sign(buyer);
      const sig = await conn.sendRawTransaction(t.serialize(), { maxRetries: 5 });
      for (let i = 0; i < 60; i++) {
        await sleep(1500);
        const st = (await conn.getSignatureStatuses([sig])).value[0];
        if (st?.err) throw new Error(`payment failed ${JSON.stringify(st.err)}`);
        if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") return sig;
      }
      throw new Error("payment not confirmed");
    } catch (e) {
      if (attempt >= 4) throw e;
      await sleep(2000);
    }
  }
}

async function main() {
  const listing = process.env.LISTING_ID
    ? { id: process.env.LISTING_ID }
    : await api("/api/listings", {
    sellerAddress: seller.toBase58(),
    title: "Handmade leather bag",
    description: "Hand-stitched tan leather crossbody bag. Photo: Trougnouf (Benoit Brummer), CC BY 4.0.",
    imageUrl: `${BASE}/demo/leather-bag.jpg`,
    priceUsd: 12,
    deliveryFeeUsd: 1.5,
    courierAddress: courier.toBase58(),
    deliveryWindowMinutes: windowMinutes,
  });
  const kp = Keypair.generate();
  const order = await api("/api/orders", {
    listingId: listing.id,
    buyerAddress: buyer.publicKey.toBase58(),
    deliveryPubkey: kp.publicKey.toBase58(),
  });
  const paySig = await pay(order.orderPda, Number(order.total));
  for (let i = 0; i < 40; i++) {
    const { order: o } = await api(`/api/orders/${order.orderId}/sync`, {});
    if (o.status === "funded") break;
    await sleep(2000);
  }
  const secret = bs58.encode(kp.secretKey);
  const payload = Buffer.from(JSON.stringify({ v: 1, o: order.orderId, k: secret }))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const result = {
    listingId: listing.id,
    listingUrl: `${BASE}/p/${listing.id}`,
    orderId: order.orderId,
    orderUrl: `${BASE}/o/${order.orderId}`,
    courierUrl: `${BASE}/courier#${payload}`,
    storageKey: `verityx:delivery:${order.orderId}`,
    deliverySecret: secret,
    deadline: order.deadline,
    createSig: order.createSig,
    paySig,
  };
  writeFileSync(out, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ ...result, deliverySecret: "<saved>", courierUrl: "<saved>" }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
