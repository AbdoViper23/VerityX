// VerityX backend + delivery-key helpers for the native courier app.
// The buyer's QR carries { orderId, deliverySecret }. The courier's wallet (Mobile Wallet Adapter)
// pays and signs confirm_delivery; the delivery key's signature proves the buyer handed over the QR.
import {
  createKeyPairFromBytes,
  getAddressFromPublicKey,
  getBase58Encoder,
  getBase64Encoder,
  getTransactionDecoder,
  partiallySignTransaction,
  type Transaction,
} from '@solana/kit'

export const API_BASE = (process.env.EXPO_PUBLIC_VERITYX_API ?? 'https://verityx-protocol.vercel.app').replace(/\/$/, '')

export type OrderStatus = 'created' | 'funded' | 'delivered' | 'refunded' | 'cancelled'

export type OrderView = {
  orderId: string
  orderPda: string
  seller: string
  buyer: string
  courier: string | null
  price: string
  courierFee: string
  platformFee: string
  total: string
  deliveryKey: string
  deadline: number
  status: OrderStatus
}

export type ListingView = { title: string; imageUrl: string | null } | null

export type QrPayload = { v: 1; o: string; k: string }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function fromBase64Url(s: string) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
}

/** Accepts the raw payload or the full `https://…/courier#<payload>` URL encoded in the QR. */
export function decodeQr(text: string): QrPayload | null {
  try {
    const frag = text.includes('#') ? text.slice(text.indexOf('#') + 1) : text
    const p = JSON.parse(fromBase64Url(frag.trim()))
    if (p?.v === 1 && UUID_RE.test(p.o) && typeof p.k === 'string') return p as QrPayload
  } catch {}
  return null
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
  return data as T
}

export function fetchOrder(orderId: string) {
  return api<{ order: OrderView; listing: ListingView }>(`/api/orders/${orderId}`)
}

/** Delivery key from the QR secret (64-byte ed25519 secret key, base58). */
export async function deliveryKeyPair(secretBase58: string) {
  const keyPair = await createKeyPairFromBytes(getBase58Encoder().encode(secretBase58))
  const address = await getAddressFromPublicKey(keyPair.publicKey)
  return { keyPair, address }
}

/**
 * Asks the server for the confirm_delivery tx with the courier's wallet as fee payer, then adds the
 * delivery-key signature locally. The wallet adds the fee-payer signature and sends it.
 */
export async function buildDeliveryTransaction(orderId: string, qr: QrPayload, courierWallet: string): Promise<Transaction> {
  const { keyPair, address } = await deliveryKeyPair(qr.k)
  const { tx } = await api<{ tx: string }>(`/api/orders/${orderId}/confirm-tx`, {
    deliveryPubkey: address,
    feePayer: courierWallet,
  })
  const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(tx))
  return partiallySignTransaction([keyPair], transaction)
}

/** Tells the backend the order settled (it verifies the signature on-chain before recording it). */
export function reportSettled(orderId: string, settleSig: string) {
  return api<{ order: OrderView | null }>(`/api/orders/${orderId}/sync`, { settleSig })
}

export const fmtUsd = (base: string | number) => `$${(Number(base) / 1e6).toFixed(2)}`
export const shortAddr = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`

/** What the seller receives from confirm_delivery (courier fee goes to the seller when there's no courier). */
export function sellerPayout(o: OrderView) {
  return Number(o.price) - Number(o.platformFee) + (o.courier ? 0 : Number(o.courierFee))
}
