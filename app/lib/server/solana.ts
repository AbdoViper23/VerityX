import "server-only";
// Server-side Solana access: connection, relayer keypair (never sent to the client),
// typed Anchor program, and the instructions the relayer submits.
import { AnchorProvider, BN, Program, type Wallet } from "@anchor-lang/core";
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  VersionedTransaction,
} from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAccount } from "@solana/spl-token";
import bs58 from "bs58";
import { Agent as UndiciAgent, fetch as undiciFetch } from "undici";
import { readFileSync } from "fs";
import { homedir } from "os";
import idl from "@/lib/anchor/verityx_escrow.json";
import type { VerityxEscrow } from "@/lib/anchor/verityx_escrow";
import {
  ataOf,
  configPda,
  orderPda,
  sellerProfilePda,
  uuidToBytes,
  vaultOf,
  type OrderStatus,
  type OrderView,
  type Reputation,
} from "@/lib/verityx";

const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";

// Reuse TLS connections to the RPC: on slow networks each new handshake can take seconds.
const rpcDispatcher = new UndiciAgent({
  keepAliveTimeout: 60_000,
  keepAliveMaxTimeout: 600_000,
  connect: { timeout: 30_000 },
  connections: 16,
});

/** The RPC drops connections now and then; retry network-level failures over a keep-alive pool. */
const fetchWithRetry: typeof fetch = async (input, init) => {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return (await undiciFetch(input as string, {
        ...(init as object),
        dispatcher: rpcDispatcher,
      } as Parameters<typeof undiciFetch>[1])) as unknown as Response;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 750 * (attempt + 1)));
    }
  }
  throw lastErr;
};

let _conn: Connection | null = null;
export function getConnection() {
  return (_conn ??= new Connection(RPC_URL, {
    commitment: "confirmed",
    fetch: fetchWithRetry,
    disableRetryOnRateLimit: false,
  }));
}

/**
 * Broadcast a fully-signed tx over HTTP and poll for `confirmed` (no WebSocket — flaky on some
 * networks), re-sending every few seconds until it lands or its blockhash expires.
 */
export async function sendAndConfirm(tx: Transaction, lastValidBlockHeight?: number): Promise<string> {
  const conn = getConnection();
  const raw = tx.serialize();
  const sig = await conn.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 3 });
  const started = Date.now();
  let lastSend = Date.now();
  while (Date.now() - started < 90_000) {
    await new Promise((r) => setTimeout(r, 1500));
    const st = (await conn.getSignatureStatuses([sig])).value[0];
    if (st?.err) throw Object.assign(new Error(`transaction failed: ${JSON.stringify(st.err)}`), { signature: sig });
    if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") return sig;
    if (lastValidBlockHeight !== undefined && (await conn.getBlockHeight("confirmed")) > lastValidBlockHeight) {
      throw Object.assign(new Error("transaction expired (blockhash) before confirming"), { signature: sig });
    }
    if (Date.now() - lastSend > 4000) {
      lastSend = Date.now();
      await conn.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
    }
  }
  throw Object.assign(new Error("transaction not confirmed in 90s"), { signature: sig });
}

/** Sign a relayer-only tx (fee payer = relayer) with a fresh blockhash and send it. */
async function sendAsRelayer(tx: Transaction): Promise<string> {
  const relayer = getRelayer();
  const { blockhash, lastValidBlockHeight } = await getConnection().getLatestBlockhash("confirmed");
  tx.feePayer = relayer.publicKey;
  tx.recentBlockhash = blockhash;
  tx.sign(relayer);
  return sendAndConfirm(tx, lastValidBlockHeight);
}

let _relayer: Keypair | null = null;
/** RELAYER_SECRET_KEY (JSON byte array or base58) or, for local dev, RELAYER_KEYPAIR_PATH. */
export function getRelayer(): Keypair {
  if (_relayer) return _relayer;
  const raw = process.env.RELAYER_SECRET_KEY?.trim();
  let secret: Uint8Array;
  if (raw) {
    secret = raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : bs58.decode(raw);
  } else if (process.env.RELAYER_KEYPAIR_PATH) {
    const p = process.env.RELAYER_KEYPAIR_PATH.replace(/^~(?=\/)/, homedir());
    secret = Uint8Array.from(JSON.parse(readFileSync(p, "utf8")));
  } else {
    throw new Error("Relayer key not configured (RELAYER_SECRET_KEY or RELAYER_KEYPAIR_PATH)");
  }
  return (_relayer = Keypair.fromSecretKey(secret));
}

let _program: Program<VerityxEscrow> | null = null;
export function getProgram(): Program<VerityxEscrow> {
  if (_program) return _program;
  const relayer = getRelayer();
  const wallet: Wallet = {
    publicKey: relayer.publicKey,
    payer: relayer,
    async signTransaction<T extends Transaction | VersionedTransaction>(tx: T) {
      if (tx instanceof VersionedTransaction) tx.sign([relayer]);
      else tx.partialSign(relayer);
      return tx;
    },
    async signAllTransactions<T extends Transaction | VersionedTransaction>(txs: T[]) {
      for (const tx of txs) await this.signTransaction(tx);
      return txs;
    },
  };
  const provider = new AnchorProvider(getConnection(), wallet, { commitment: "confirmed" });
  return (_program = new Program<VerityxEscrow>(idl as VerityxEscrow, provider));
}

export type ConfigView = { authority: PublicKey; treasury: PublicKey; mint: PublicKey; feeBps: number };
let _config: ConfigView | null = null;
export async function fetchConfig(): Promise<ConfigView> {
  if (_config) return _config;
  const c = await getProgram().account.config.fetch(configPda());
  return (_config = { authority: c.authority, treasury: c.treasury, mint: c.mint, feeBps: c.feeBps });
}

const statusOf = (s: object) => Object.keys(s)[0] as OrderStatus;

export async function fetchOrder(orderId: string) {
  return getProgram().account.order.fetchNullable(orderPda(orderId));
}
export type RawOrder = NonNullable<Awaited<ReturnType<typeof fetchOrder>>>;

export async function vaultBalance(orderId: string, mint: PublicKey): Promise<bigint | null> {
  try {
    return (await getAccount(getConnection(), vaultOf(orderId, mint), "confirmed")).amount;
  } catch {
    return null; // closed or not created
  }
}

export function toOrderView(orderId: string, o: RawOrder, vault: bigint | null): OrderView {
  return {
    orderId,
    orderPda: orderPda(orderId).toBase58(),
    vault: vaultOf(orderId, o.mint).toBase58(),
    seller: o.seller.toBase58(),
    buyer: o.buyer.toBase58(),
    courier: o.courier.equals(PublicKey.default) ? null : o.courier.toBase58(),
    mint: o.mint.toBase58(),
    price: o.price.toString(),
    courierFee: o.courierFee.toString(),
    platformFee: o.platformFee.toString(),
    total: o.total.toString(),
    deliveryKey: o.deliveryKey.toBase58(),
    createdAt: o.createdAt.toNumber(),
    deadline: o.deadline.toNumber(),
    fundedAt: o.fundedAt.toNumber(),
    settledAt: o.settledAt.toNumber(),
    status: statusOf(o.status),
    vaultBalance: vault === null ? null : vault.toString(),
  };
}

export async function getOrderView(orderId: string): Promise<OrderView | null> {
  const o = await fetchOrder(orderId);
  if (!o) return null;
  return toOrderView(orderId, o, await vaultBalance(orderId, o.mint));
}

export async function fetchReputation(seller: string): Promise<Reputation> {
  const p = await getProgram().account.sellerProfile.fetchNullable(sellerProfilePda(new PublicKey(seller)));
  return p
    ? { delivered: p.deliveredCount, refunded: p.refundedCount, cancelled: p.cancelledCount, volume: p.volume.toString() }
    : { delivered: 0, refunded: 0, cancelled: 0, volume: "0" };
}

// ---------- instructions submitted by the relayer ----------

export async function sendCreateOrder(args: {
  orderId: string;
  seller: PublicKey;
  buyer: PublicKey;
  courier: PublicKey | null;
  price: number;
  courierFee: number;
  deadline: number;
  deliveryKey: PublicKey;
}): Promise<string> {
  const program = getProgram();
  const config = await fetchConfig();
  const order = orderPda(args.orderId);
  const tx = await program.methods
    .createOrder(
      Array.from(uuidToBytes(args.orderId)),
      new BN(args.price),
      new BN(args.courierFee),
      new BN(args.deadline),
      args.deliveryKey,
      args.courier,
    )
    .accountsPartial({
      authority: getRelayer().publicKey,
      config: configPda(),
      seller: args.seller,
      buyer: args.buyer,
      mint: config.mint,
      order,
      vault: ataOf(order, config.mint),
      sellerProfile: sellerProfilePda(args.seller),
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .transaction();
  return sendAsRelayer(tx);
}

export async function sendMarkFunded(orderId: string, o: RawOrder): Promise<string> {
  const tx = await getProgram()
    .methods.markFunded()
    .accountsPartial({
      payer: getRelayer().publicKey,
      order: orderPda(orderId),
      mint: o.mint,
      vault: vaultOf(orderId, o.mint),
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .transaction();
  return sendAsRelayer(tx);
}

/**
 * The exact confirm_delivery instruction the server expects for this order (also used by /api/relay).
 * `payer` defaults to the relayer; the native courier app passes its own MWA wallet so the courier
 * signs and pays (that tx never goes through /api/relay).
 */
export async function buildConfirmIx(
  orderId: string,
  o: RawOrder,
  payer: PublicKey = getRelayer().publicKey,
): Promise<TransactionInstruction> {
  const config = await fetchConfig();
  const order = orderPda(orderId);
  const hasCourier = !o.courier.equals(PublicKey.default);
  return getProgram()
    .methods.confirmDelivery()
    .accountsPartial({
      payer,
      deliverySigner: o.deliveryKey,
      config: configPda(),
      order,
      mint: o.mint,
      vault: ataOf(order, o.mint),
      sellerOwner: o.seller,
      treasuryOwner: config.treasury,
      buyerOwner: o.buyer,
      courierOwner: hasCourier ? o.courier : null,
      sellerToken: ataOf(o.seller, o.mint),
      treasuryToken: ataOf(config.treasury, o.mint),
      buyerToken: ataOf(o.buyer, o.mint),
      courierToken: hasCourier ? ataOf(o.courier, o.mint) : null,
      sellerProfile: sellerProfilePda(o.seller),
      authorityReceiver: config.authority,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .instruction();
}

export const CONFIRM_CU_LIMIT = 300_000;

/**
 * Unsigned confirm_delivery tx. Fee payer = relayer (web courier, co-signed via /api/relay) or,
 * for the native app, the courier's own wallet. The courier adds the delivery-key signature.
 */
export async function buildConfirmTx(orderId: string, o: RawOrder, feePayer?: PublicKey): Promise<string> {
  const payer = feePayer ?? getRelayer().publicKey;
  const { blockhash, lastValidBlockHeight } = await getConnection().getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight })
    .add(ComputeBudgetProgram.setComputeUnitLimit({ units: CONFIRM_CU_LIMIT }))
    .add(await buildConfirmIx(orderId, o, payer));
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}

function refundAccounts(orderId: string, o: RawOrder, config: ConfigView) {
  const order = orderPda(orderId);
  return {
    config: configPda(),
    order,
    mint: o.mint,
    vault: ataOf(order, o.mint),
    buyerOwner: o.buyer,
    buyerToken: ataOf(o.buyer, o.mint),
    sellerProfile: sellerProfilePda(o.seller),
    tokenProgram: TOKEN_PROGRAM_ID,
    associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
    systemProgram: SystemProgram.programId,
    authorityReceiver: config.authority,
  };
}

export async function sendRefund(orderId: string, o: RawOrder): Promise<string> {
  const config = await fetchConfig();
  const tx = await getProgram()
    .methods.refund()
    .accountsPartial({ payer: getRelayer().publicKey, ...refundAccounts(orderId, o, config) })
    .transaction();
  return sendAsRelayer(tx);
}

export async function sendCancel(orderId: string, o: RawOrder): Promise<string> {
  const config = await fetchConfig();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { authorityReceiver, ...accounts } = refundAccounts(orderId, o, config);
  const tx = await getProgram()
    .methods.cancelOrder()
    .accountsPartial({ authority: getRelayer().publicKey, ...accounts })
    .transaction();
  return sendAsRelayer(tx);
}

/** Turn Anchor/RPC errors into a short message for the client. */
export function chainErrorMessage(e: unknown): string {
  const err = e as { error?: { errorCode?: { code?: string }; errorMessage?: string }; message?: string; logs?: string[] };
  if (err?.error?.errorCode?.code) return `${err.error.errorCode.code}: ${err.error.errorMessage ?? ""}`.trim();
  const log = err?.logs?.find((l) => l.includes("Error Code:"));
  if (log) return log.slice(log.indexOf("Error Code:"));
  return err?.message?.slice(0, 300) ?? "Unknown error";
}
