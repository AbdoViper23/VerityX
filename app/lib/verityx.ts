// Isomorphic helpers shared by server routes and client components.
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_VERITYX_PROGRAM_ID || "GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e",
);
export const USDC_MINT = new PublicKey(
  process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
);
export const USDC_DECIMALS = 6;
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://localhost:3000").replace(/\/$/, "");
/** Where Pollar sends the buyer's payment: the order PDA (owner) or the vault ATA directly. */
export const POLLAR_PAY_TO: "owner" | "ata" =
  process.env.NEXT_PUBLIC_POLLAR_PAY_TO === "ata" ? "ata" : "owner";

export type OrderStatus = "created" | "funded" | "delivered" | "refunded" | "cancelled";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: unknown): s is string => typeof s === "string" && UUID_RE.test(s);

export const uuidToBytes = (uuid: string): Buffer => {
  if (!isUuid(uuid)) throw new Error("invalid order id");
  return Buffer.from(uuid.split("-").join(""), "hex");
};

export const configPda = () => PublicKey.findProgramAddressSync([Buffer.from("config")], PROGRAM_ID)[0];
export const orderPda = (orderId: string) =>
  PublicKey.findProgramAddressSync([Buffer.from("order"), uuidToBytes(orderId)], PROGRAM_ID)[0];
export const sellerProfilePda = (seller: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("seller"), seller.toBuffer()], PROGRAM_ID)[0];
export const ataOf = (owner: PublicKey, mint: PublicKey = USDC_MINT) =>
  getAssociatedTokenAddressSync(mint, owner, true);
export const vaultOf = (orderId: string, mint: PublicKey = USDC_MINT) => ataOf(orderPda(orderId), mint);

export const usdToBase = (usd: number) => Math.round(usd * 10 ** USDC_DECIMALS);
export const baseToUsd = (base: number | bigint | string) => Number(base) / 10 ** USDC_DECIMALS;
export const fmtUsd = (base: number | bigint | string) => `$${baseToUsd(base).toFixed(2)}`;

export const isPubkey = (s: unknown): s is string => {
  if (typeof s !== "string" || s.length < 32 || s.length > 44) return false;
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
};

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
export const shortAddr = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

// QR payload: base64url(JSON {v:1, o:orderId, k:deliverySecretBase58}), carried in the URL hash
// so it never reaches the server in request logs.
export type QrPayload = { v: 1; o: string; k: string };

function toB64url(s: string) {
  return btoa(s).split("+").join("-").split("/").join("_").replace(/=+$/, "");
}
function fromB64url(s: string) {
  return atob(s.split("-").join("+").split("_").join("/"));
}

export const encodeQr = (p: QrPayload, origin = APP_URL) => `${origin}/courier#${toB64url(JSON.stringify(p))}`;

export function decodeQr(text: string): QrPayload | null {
  try {
    const frag = text.includes("#") ? text.slice(text.indexOf("#") + 1) : text;
    const p = JSON.parse(fromB64url(frag.trim()));
    if (p?.v === 1 && isUuid(p.o) && typeof p.k === "string") return p as QrPayload;
  } catch {}
  return null;
}

export const deliveryStorageKey = (orderId: string) => `verityx:delivery:${orderId}`;

/** Public, JSON-safe view of an on-chain order returned by the API. */
export type OrderView = {
  orderId: string;
  orderPda: string;
  vault: string;
  seller: string;
  buyer: string;
  courier: string | null;
  mint: string;
  price: string;
  courierFee: string;
  platformFee: string;
  total: string;
  deliveryKey: string;
  createdAt: number;
  deadline: number;
  fundedAt: number;
  settledAt: number;
  status: OrderStatus;
  vaultBalance: string | null;
};

export type ListingView = {
  id: string;
  sellerAddress: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  priceUsd: number;
  deliveryFeeUsd: number;
  courierAddress: string | null;
  deliveryWindowMinutes: number;
  createdAt: string;
};

export type Reputation = {
  delivered: number;
  refunded: number;
  cancelled: number;
  volume: string;
};

export type OrderMirror = {
  id: string;
  listingId: string;
  sellerAddress: string;
  buyerAddress: string;
  orderPda: string;
  vaultAta: string;
  totalBase: string;
  status: OrderStatus;
  deadline: string;
  createSig: string | null;
  fundSig: string | null;
  settleSig: string | null;
  createdAt: string;
  updatedAt: string;
};
