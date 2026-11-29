// Automated end-to-end test of the native courier app's delivery path, against a live VerityX API
// and Solana devnet (real transactions).
//
// It runs the app's OWN transaction code (src/features/deliver/verityx-api.ts): decode the buyer's QR,
// fetch the order, ask the API for confirm_delivery with the courier wallet as fee payer, add the
// delivery-key signature. A local keypair stands in for the Mobile Wallet Adapter wallet: it adds the
// fee-payer signature and sends, exactly what `signAndSendTransactions` does on the phone.
// Not covered: the MWA handshake with a wallet app and the camera UI.
//
// 1) seed a funded order:  (repo root) npx tsx scripts/demo-seed.ts /tmp/order.json
// 2) run:                  (mobile/)   npx tsx scripts/e2e-courier.ts /tmp/order.json [courier-keypair.json]
// The courier keypair (default ~/.config/solana/verityx-dev-courier.json) needs a little devnet SOL.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import {
  createKeyPairFromBytes,
  createSolanaRpc,
  getAddressFromPublicKey,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  signTransaction,
  type Signature,
} from '@solana/kit'
import {
  buildDeliveryTransaction,
  decodeQr,
  fetchOrder,
  reportSettled,
  sellerPayout,
} from '../src/features/deliver/verityx-api'

const MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'
const TREASURY = '8AR9jzUWJHmkuKLMscKAuZxpP4pMHfUquDkTvomtGvbe'
const rpc = createSolanaRpc(process.env.SOLANA_RPC_URL ?? 'https://api.devnet.solana.com')
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let failures = 0
function expect(ok: boolean, what: string) {
  console.log(`${ok ? '  ✓' : '  ✗'} ${what}`)
  if (!ok) failures++
}

async function main() {
  const [seedPath, keyPath = `${homedir()}/.config/solana/verityx-dev-courier.json`] = process.argv.slice(2)
  if (!seedPath) throw new Error('usage: e2e-courier.ts <order.json from scripts/demo-seed.ts> [courier-keypair.json]')
  const seed = JSON.parse(readFileSync(seedPath, 'utf8')) as { courierUrl: string; orderId: string }

  // The "wallet": a local keypair instead of a Mobile Wallet Adapter wallet app.
  const wallet = await createKeyPairFromBytes(new Uint8Array(JSON.parse(readFileSync(keyPath.replace(/^~/, homedir()), 'utf8'))))
  const walletAddress = await getAddressFromPublicKey(wallet.publicKey)
  console.log(`courier wallet ${walletAddress}`)

  // 1. Scan: the QR encodes https://…/courier#<payload>
  const qr = decodeQr(seed.courierUrl)
  expect(qr !== null && qr.o === seed.orderId, 'QR decodes to the order id and delivery key')
  if (!qr) throw new Error('bad QR')

  // 2. Order summary shown before confirming
  const { order } = await fetchOrder(qr.o)
  expect(order.status === 'funded', `order is funded (${order.status})`)

  // 3. App builds the transaction: API confirm-tx (fee payer = courier wallet) + delivery-key signature
  const partial = await buildDeliveryTransaction(qr.o, qr, walletAddress)
  const signers = Object.keys(partial.signatures)
  expect(signers[0] === walletAddress, 'fee payer is the courier wallet (not the relayer)')
  expect(signers.length === 2 && partial.signatures[signers[1] as keyof typeof partial.signatures] !== null,
    'delivery-key signature added on the device')

  // 4. Wallet signs as fee payer and sends (what MWA signAndSendTransactions does)
  const signed = await signTransaction([wallet], partial)
  const sig: Signature = getSignatureFromTransaction(signed)
  await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
  console.log(`  sent https://explorer.solana.com/tx/${sig}?cluster=devnet`)
  let meta = null
  for (let i = 0; i < 40 && !meta; i++) {
    await sleep(1500)
    const t = await rpc.getTransaction(sig, { commitment: 'confirmed', maxSupportedTransactionVersion: 0, encoding: 'json' }).send()
    meta = t?.meta ?? null
  }
  expect(meta !== null && meta.err === null, 'confirm_delivery confirmed on devnet without error')
  if (!meta) throw new Error('transaction not confirmed')

  // 5. Exact payouts, read from the transaction's token balance changes
  const delta = (owner: string) => {
    const pick = (list: typeof meta.preTokenBalances) =>
      Number(list?.find((b) => b.owner === owner && b.mint === MINT)?.uiTokenAmount.amount ?? 0)
    return pick(meta!.postTokenBalances) - pick(meta!.preTokenBalances)
  }
  expect(delta(order.seller) === sellerPayout(order), `seller +${sellerPayout(order) / 1e6} USDC`)
  if (order.courier) expect(delta(order.courier) === Number(order.courierFee), `courier +${Number(order.courierFee) / 1e6} USDC`)
  expect(delta(TREASURY) === Number(order.platformFee), `platform fee +${Number(order.platformFee) / 1e6} USDC`)

  // 6. App reports the settlement; backend verifies on-chain and marks it delivered
  const after = await reportSettled(qr.o, sig)
  expect(after.order?.status === 'delivered', `order status delivered (${after.order?.status})`)

  // 7. The same QR cannot pay out twice
  let replay = false
  try {
    await buildDeliveryTransaction(qr.o, qr, walletAddress)
  } catch {
    replay = true
  }
  expect(replay, 'a second confirm for the same order is refused')

  console.log(failures ? `\n${failures} check(s) FAILED` : '\nALL CHECKS PASSED')
  process.exit(failures ? 1 : 0)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
