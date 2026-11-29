# VerityX Courier — native Android app (Solana Mobile)

The courier's side of [VerityX](../README.md): stand at the buyer's door, scan their delivery QR, and settle the escrow **from your own wallet over Mobile Wallet Adapter**. One atomic Solana transaction pays the seller, the courier fee (to the courier payout address recorded in the order) and the platform fee and adds a delivery to the seller's on-chain reputation.

📱 **Download:** [verityx-courier.apk](https://github.com/AbdoViper23/VerityX/releases/latest/download/verityx-courier.apk) · [release notes](https://github.com/AbdoViper23/VerityX/releases/latest)

## The flow
```mermaid
sequenceDiagram
  participant C as Courier (VerityX Courier app)
  participant W as Wallet (MWA)
  participant API as VerityX API
  participant P as verityx_escrow (devnet)
  C->>W: connect (Mobile Wallet Adapter)
  C->>C: scan buyer's QR with the camera → orderId + delivery key
  C->>API: POST /api/orders/:id/confirm-tx { feePayer: courier wallet }
  API-->>C: confirm_delivery tx (courier = fee payer, unsigned)
  C->>C: partiallySignTransaction with the delivery key
  C->>W: signAndSendTransactions
  W->>P: confirm_delivery → seller + courier + fee paid, vault closed, reputation +1
```

- **The courier signs and pays on-chain.** The backend only builds the transaction; the backend relayer is not involved in this path.
- **The delivery key never leaves the phone.** It comes from the buyer's QR, signs locally, and is required by the program — without the QR, no payout.
- **Funds can't be redirected.** The program constrains every destination token account to the owners recorded in the order, whoever builds the transaction.

## Solana Mobile checklist
| | |
|---|---|
| Official template | `npx solana-mobile create` → **`expo-kit-wallet`** (Expo · `@solana/kit` · `@wallet-ui/react-native-kit`) |
| Native Android | Expo / React Native, package `xyz.verityx.courier`, arm64-v8a + x86_64, target SDK 36 |
| Mobile Wallet Adapter | connect + `signAndSendTransactions` of the real `confirm_delivery` |
| Phone-native capability | camera QR scanner (`expo-camera`) |
| Seeker | template's `.skr` domain and **Seeker Genesis Token** badge on the Wallet tab |
| APK | built from source by [GitHub Actions](../.github/workflows/android-apk.yml), published as a [release](https://github.com/AbdoViper23/VerityX/releases/latest) |

## Where the code is
| Path | What |
|---|---|
| [`src/app/(deliver)/`](src/app/(deliver)) | **Deliver** tab (the app's home) |
| [`src/features/deliver/deliver-feature.tsx`](src/features/deliver/deliver-feature.tsx) | camera scanner, order summary, confirm with the wallet |
| [`src/features/deliver/verityx-api.ts`](src/features/deliver/verityx-api.ts) | QR payload decoding, `confirm-tx` call, delivery-key partial signing |
| [`src/features/core/data-access/app-providers.tsx`](src/features/core/data-access/app-providers.tsx) | MWA app identity ("VerityX Courier") |
| `src/features/wallet/`, `src/features/tools/` | template wallet tab (balance, activity, `.skr`, Seeker badge) and MWA tools |

Server side: [`app/app/api/orders/[id]/confirm-tx/route.ts`](../app/app/api/orders/%5Bid%5D/confirm-tx/route.ts) builds `confirm_delivery` with the courier's wallet as fee payer.

## Try it
1. Install the APK on an Android phone with an MWA wallet set to **devnet** (Phantom or Solflare), holding a little devnet SOL for the fee ([faucet.solana.com](https://faucet.solana.com)).
   Emulator: install the Fake Wallet with `npx solana-mobile@latest device install fakewallet`.
2. As a buyer, pay an order on https://verityx-protocol.vercel.app and open its **delivery QR**.
3. In VerityX Courier: **Connect wallet** → **Scan delivery QR** → **Confirm delivery** → approve in the wallet → open the transaction in the explorer.

## Automated end-to-end test
[`scripts/e2e-courier.ts`](scripts/e2e-courier.ts) runs **the app's own delivery code** ([`verityx-api.ts`](src/features/deliver/verityx-api.ts)) against the live API and Solana devnet. A local keypair stands in for the MWA wallet (it adds the fee-payer signature and sends, like `signAndSendTransactions`).

```bash
npx tsx scripts/demo-seed.ts /tmp/order.json           # repo root: a real funded order on production
cd mobile && npx tsx scripts/e2e-courier.ts /tmp/order.json
```
Last run — **11/11 checks passed** ([transaction](https://explorer.solana.com/tx/Fg5VWkT5PV6pH5RCcmPyc8ieHmmqbs5rYg7pyiCgHQtSGGYUd2wvezYdx2DMCm8SQSvhroBoZPcz6GVmYHyx2gz?cluster=devnet)):
```
✓ QR decodes to the order id and delivery key      ✓ seller +11.82 USDC
✓ order is funded                                   ✓ courier +1.5 USDC
✓ fee payer is the courier wallet (not the relayer) ✓ platform fee +0.18 USDC
✓ delivery-key signature added on the device       ✓ order status delivered
✓ confirm_delivery confirmed on devnet              ✓ a second confirm for the same order is refused
```
Not covered by the test: the MWA handshake with a wallet app and the camera UI. A manual run on a physical phone was skipped for lack of time before the hackathon deadline.

## Build from source
```bash
npm install
npm run android        # development build (expo-dev-client; not Expo Go)
```
The release APK is built in CI: [`.github/workflows/android-apk.yml`](../.github/workflows/android-apk.yml) (`expo prebuild` + `gradlew assembleRelease`). Optional `EXPO_PUBLIC_VERITYX_API` points the app at another VerityX deployment (default `https://verityx-protocol.vercel.app`).

## Notes
- Devnet only. The `.skr` domain and Seeker Genesis Token lookups read mainnet (template behaviour).
- Hackathon build signed with a debug key.
