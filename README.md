# VerityX — pay strangers online like it's cash on delivery

**An escrow checkout for WhatsApp & Instagram sellers, settled on Solana, with Google login and one-tap USDC payments through Pollar.**

Built for the **Dev3pack Global Hackathon (Solana), 27–29 Nov 2026** · Tracks: **Best App Overall on Solana · Pollar Payments · Solana Mobile (Seeker)**

| | |
|---|---|
| ▶️ **Demo video (2:31)** | **https://youtu.be/nOu1OcX57Vs** |
| 🌐 **Live app (Solana devnet)** | **https://verityx-protocol.vercel.app** |
| ⛓️ **Program (devnet)** | [`GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e`](https://explorer.solana.com/address/GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e?cluster=devnet) |
| 📱 **Courier app APK (Android)** | [**verityx-courier.apk**](https://github.com/AbdoViper23/VerityX/releases/latest/download/verityx-courier.apk) · [release notes](https://github.com/AbdoViper23/VerityX/releases/latest) |

---

## TL;DR
- **Real problem, real users.** Social-commerce buyers won't prepay strangers and sellers won't ship first, so cash on delivery dominates — with cash-carrying couriers, refused deliveries and no portable seller reputation.
- **The fix is one escrow link.** The buyer pays USDC after a **Google login (Pollar)**; the money is **held in a Solana program** until the buyer shows a **delivery QR** at the door. **One atomic transaction** then pays the seller, the courier and the platform fee and adds a delivery to the seller's **on-chain reputation**. Not delivered in time → **one-tap refund**.
- **It works end to end on devnet**, with real transactions for every money movement — see [Proof on devnet](#proof-on-devnet).

## The problem
Millions of people sell through WhatsApp and Instagram DMs. Every sale starts with *"can I pay on delivery?"*. Buyers fear scams, sellers fear vanishing buyers, so everything becomes **cash on delivery**: couriers carry cash, buyers refuse at the door and the seller pays for the failed trip. A good seller has no reputation they can carry between chats.

## How it works
| | Who | What happens | On-chain |
|---|---|---|---|
| 1 | **Seller** | Creates a payment link (item, price, delivery fee, deadline) and shares it on WhatsApp — rich link preview included | — |
| 2 | **Buyer** | Opens the link, sees the total and the seller's **on-chain delivery record**, logs in with **Google or email via Pollar** | `create_order` → Order PDA + USDC vault |
| 3 | **Buyer** | Pays in one tap. **Pollar** sends USDC to the order's escrow — **the app sponsors the fee**, so the buyer needs no SOL | USDC transfer → `mark_funded` |
| 4 | **Buyer** | Gets a **delivery QR**. At the door: check the item first, then show the QR | — |
| 5 | **Courier** | Scans the QR (web page or **native Android app with Mobile Wallet Adapter**) | `confirm_delivery`: seller + courier + fee paid, vault closed, reputation +1 — **one atomic tx** |
| ↺ | **Buyer** | Not delivered by the deadline? **"Get my money back"** returns every cent | `refund` (anyone, after the deadline) |

## Proof on devnet
Every money movement below is a real Solana devnet transaction from the order shown in the **demo video** (12.00 USDC bag + 1.50 USDC delivery):

| Step | Transaction |
|---|---|
| Order created (Order PDA + vault) | [`3mw7cQ…`](https://explorer.solana.com/tx/3mw7cQbDnVvyqT2Cxbt9YkAVCBvXN7qzEjJSpoqAH4uK2hYfQxLfv5hv2K5cjubn4eqxcZDt9uMXNsDcB1EvhEC3?cluster=devnet) |
| Escrow funded (`mark_funded`) | [`4nBwzL…`](https://explorer.solana.com/tx/4nBwzL4zh7UeKxGHke6A8KmSM6G7Swp3RUvqrJwGDvfgKNZLsDe828GuGm4c2NEH8UzMdp5Xp4mf4CFkdjSag4ZJ?cluster=devnet) |
| **Delivery confirmed — one atomic payout**: seller **+11.82**, courier **+1.50**, platform **+0.18**, escrow **−13.50 → 0** | [`2RdQMH…`](https://explorer.solana.com/tx/2RdQMHmzBkynof6V64C8yo9EL39EJNMq9pVgnydpJsp1RePoFzqX9BwXeN2x1hjApNnswP1Nqux2Gf8P8CzGQrju?cluster=devnet) |
| Refund after the deadline (second order): whole escrow back to the buyer | [`2hRC4W…`](https://explorer.solana.com/tx/2hRC4WJRhHeZT8Su7uC2ZJq72sUtHAdeMGCxcv7WN2oYGVedM7guMumvB8AFZ5HxhAsU4g94XitSbz9AUfS3Qdf5?cluster=devnet) |
| **Buyer payment through Pollar** — signed by the buyer's Pollar wallet, **fee paid by Pollar's sponsor wallet**, USDC sent straight to the order escrow | [`4jTHSD…`](https://explorer.solana.com/tx/4jTHSDJUNSipZvttdoQA8gEM8QKHXLjtnEEqjZW9D2rYFDZ8dQWMrZYAe5HqW6kwNJ7t6yLLe8NNTJJTvSEHJDpb?cluster=devnet) |

Reproduce it yourself: `BASE=https://verityx-protocol.vercel.app npx tsx scripts/e2e-api.ts` runs the whole golden path against production and asserts the exact payout amounts.

---

## Why it deserves each track

### 🏆 Best App Overall on Solana
- **A real user with a daily problem** — social sellers and their buyers — and a product a non-crypto person can use: Google login, a dollar amount, a "your money is protected" screen, a QR.
- **A working product, not slides:** link → Google login → pay → escrow → QR scan → payout, plus expiry refund and seller cancel, all live on devnet.
- **Solana is load-bearing, not decorative:**
  - **Sub-cent fees** make escrow viable for a $10 order (the payout above cost 0.00001 SOL).
  - **Atomic settlement:** fee → treasury, price − fee → seller, delivery fee → courier, overpayment → buyer, vault closed, reputation +1 — all-or-nothing in one instruction.
  - **Programmable, permissionless refunds** after the deadline; funds can only ever return to the recorded buyer.
  - **Portable reputation** in a `SellerProfile` PDA (delivered / expired / cancelled / volume) that any marketplace can read.
- **Security first:** destination accounts are constrained on-chain to the owners recorded in the order, and the relayer co-signs only a byte-identical `confirm_delivery` (details below).

### 💳 Pollar Payments
Pollar is the payment rail for both sides — the buyer never sees the word *crypto*.

| Pollar feature | How VerityX uses it | Code |
|---|---|---|
| Google / email OTP login, embedded Solana wallet provisioned at login | Buyers and sellers sign in; their Pollar Solana address is the order's buyer (refund owner) or seller (payout owner) | [`app/components/pollar.tsx`](app/components/pollar.tsx) (`LoginGate`, `useSolanaAccount`) |
| `sendPayment({ chain: 'SOLANA', destination, amount, mint })` with **sponsored fees** | One-tap USDC payment **straight into the order's escrow** (the Order PDA; Pollar resolves its token account) — the buyer needs no SOL | [`app/app/p/[listingId]/checkout.tsx`](app/app/p/%5BlistingId%5D/checkout.tsx) |
| Wallet balance + Receive modal | Seller/buyer account card shows the USDC balance, copy address and **Add funds** | [`app/components/pollar.tsx`](app/components/pollar.tsx) (`AccountChip`) |
| Seller payouts | `confirm_delivery` pays the seller's **Pollar wallet** directly | program + [`app/lib/server/solana.ts`](app/lib/server/solana.ts) |

- **Proof:** the Pollar payment above — buyer's Pollar wallet signs, **Pollar's sponsor pays the fee**, USDC lands in the program-owned vault.
- **Research first:** we verified the Solana API surface from the `@pollar/core` 0.12 type definitions before building ([`docs/04_POLLAR.md`](docs/04_POLLAR.md)), including that Pollar can pay an **off-curve PDA owner** — the design decision that lets the buyer pay an escrow without ever signing a program instruction.
- **Roadmap:** sellers cash out through Pollar's local ramps (LATAM first).

### 📱 Solana Mobile (Seeker)
[`mobile/`](mobile) is **VerityX Courier**, a native Android app for the person at the door — the part of the product that only makes sense on a phone.

| Requirement | VerityX Courier |
|---|---|
| Start from an official template | `npx solana-mobile create` → **`expo-kit-wallet`** (Expo + `@solana/kit` + `@wallet-ui/react-native-kit`) |
| Native Android (no web wrapper) | Expo / React Native app, package `xyz.verityx.courier`, arm64-v8a + x86_64 |
| Working wallet flow (MWA) | Courier **connects with Mobile Wallet Adapter**, then **signs and sends `confirm_delivery` with their own wallet** (`signAndSendTransactions`) |
| Uses what a phone can do | **Native camera QR scanner** (`expo-camera`) at the buyer's door |
| Installable APK | [verityx-courier.apk](https://github.com/AbdoViper23/VerityX/releases/latest/download/verityx-courier.apk), built from source by [GitHub Actions](.github/workflows/android-apk.yml) |
| Deployed | Talks to the live API and the devnet program |
| Tested | Automated e2e test ([`mobile/scripts/e2e-courier.ts`](mobile/scripts/e2e-courier.ts)) drives the app's own code: QR decode → order fetch → `confirm-tx` with the courier wallet as fee payer → delivery-key signature → wallet signs & sends → exact payouts asserted → replay refused. [Passing run](https://explorer.solana.com/tx/Fg5VWkT5PV6pH5RCcmPyc8ieHmmqbs5rYg7pyiCgHQtSGGYUd2wvezYdx2DMCm8SQSvhroBoZPcz6GVmYHyx2gz?cluster=devnet) |
| Seeker bonus | Keeps the template's Seeker features: `.skr` domain and **Seeker Genesis Token** badge on the Wallet tab |

**How the courier's payout works:** the server builds `confirm_delivery` with the **courier's wallet as fee payer**; the app adds the **delivery-key signature** from the buyer's QR (Kit `partiallySignTransaction`) and hands the transaction to the wallet over MWA to sign and send. The courier signs and pays the network fee from their phone — the backend relayer is not involved. Payout destinations still come only from the order (the courier fee goes to the courier address recorded at checkout), so whoever submits the transaction cannot redirect funds. Details: [`mobile/README.md`](mobile/README.md).

---

## Architecture
```mermaid
flowchart LR
  subgraph Phones
    S[Seller · /sell]
    B[Buyer · /p/:listing · /o/:order]
    C[Courier · /courier web or Android app]
  end
  subgraph Vercel["Next.js on Vercel"]
    API[API routes]
    R[Relayer: fee payer + config.authority]
  end
  DB[(Supabase · listings + order mirror)]
  P[Pollar · Google/email login · embedded wallet · sponsored USDC transfers]
  W[Courier wallet · Mobile Wallet Adapter]
  subgraph Devnet["Solana devnet"]
    PG[verityx_escrow program]
    V[(Order PDA + USDC vault)]
    SP[(SellerProfile PDA)]
  end
  S & B --> P
  P -- "USDC → order escrow" --> V
  S & B & C --> API --> DB
  API -- "create / mark_funded / refund / cancel" --> R --> PG
  C -- "web: confirm_delivery, relayer co-signs after validation" --> API
  C -- "app: confirm_delivery signed & paid by courier" --> W --> PG
  PG --- V & SP
```

**Key design decisions**
- **The buyer never signs a program instruction.** Pollar's embedded wallet makes a plain USDC transfer to the order's escrow; the program verifies the balance in `mark_funded`. Works with any wallet that can send USDC.
- **A delivery key, not a guessable code.** The buyer's browser generates an ephemeral ed25519 keypair; only its public key is stored in the order. The QR carries the secret in the URL fragment (never sent to our server). `confirm_delivery` requires that key as a **signer** — the backend cannot confirm a delivery on its own.
- **On-chain is the source of truth** for money and status; Supabase only stores listing metadata and a mirror for fast lists.

## The program — `verityx_escrow`
Anchor 1.2 · `anchor_spl::token_interface` (Token and Token-2022) · [`programs/verityx_escrow`](programs/verityx_escrow)

| Instruction | Signer | Effect |
|---|---|---|
| `initialize_config(fee_bps)` / `update_config` | admin | relayer authority, treasury, USDC mint, fee (≤ 10%) |
| `create_order(order_id, price, courier_fee, deadline, delivery_key, courier?)` | authority | Order PDA + vault ATA + SellerProfile |
| `mark_funded()` | anyone | Created → Funded once `vault ≥ total` |
| `confirm_delivery()` | **delivery key** (+ any fee payer) | atomic payout, overpayment back to buyer, vault closed, reputation +1 |
| `refund()` | anyone, **after the deadline** | whole vault → buyer |
| `cancel_order()` | authority (seller-requested) | whole vault → buyer |

**Security invariants — covered by 12 tests** ([`tests/verityx_escrow.ts`](tests/verityx_escrow.ts), `npm test`):
1. Funds leave the vault only to ATAs of owners recorded in the order/config — a payout redirected to another owner fails.
2. `confirm_delivery` fails without the delivery-key signature.
3. `refund` fails before the deadline; `cancel_order` fails for anyone but the authority.
4. No instruction works twice (Created → Funded → Delivered | Refunded | Cancelled).
5. A partial deposit cannot be marked funded.
6. Wrong mint rejected; duplicate participants rejected; checked math everywhere.

**Relayer hardening** ([`app/lib/server/relay.ts`](app/lib/server/relay.ts)): the relayer co-signs only a transaction whose single program instruction is **byte-identical** to the `confirm_delivery` the server derives for that order, with the relayer as fee payer, a valid delivery-key signature, and at most a capped `SetComputeUnitLimit` — **no priority fees** (no draining the relayer), no extra instructions or accounts. The end-to-end script proves three tampering attempts are rejected.

## What's real
| Feature | Status |
|---|---|
| Escrow, atomic payout, refund, cancel, reputation | ✅ Real devnet transactions (`verityx_escrow`) — [proof](#proof-on-devnet) |
| Buyer Google login + USDC payment | ✅ Pollar (embedded wallet, sponsored fee) — [proof tx](https://explorer.solana.com/tx/4jTHSDJUNSipZvttdoQA8gEM8QKHXLjtnEEqjZW9D2rYFDZ8dQWMrZYAe5HqW6kwNJ7t6yLLe8NNTJJTvSEHJDpb?cluster=devnet) |
| Delivery QR + web courier confirm | ✅ Ephemeral delivery key; relayer pays the fee after validation |
| Native Android courier app | ✅ Built from the official template; MWA connect + camera QR scan + `signAndSendTransactions` of the real `confirm_delivery`; [APK](https://github.com/AbdoViper23/VerityX/releases/latest) built from source in CI. **Automated end-to-end test** runs the app's own delivery code against production on devnet — 11/11 checks, [tx](https://explorer.solana.com/tx/Fg5VWkT5PV6pH5RCcmPyc8ieHmmqbs5rYg7pyiCgHQtSGGYUd2wvezYdx2DMCm8SQSvhroBoZPcz6GVmYHyx2gz?cluster=devnet). A manual run on a physical phone was skipped for lack of time (hackathon deadline) |
| Seller dashboard, links, WhatsApp share, OG preview | ✅ Live on Vercel |
| Listings / order list | Supabase mirror; on-chain state is authoritative |
| USDC | Circle devnet USDC (`4zMMC9…DncDU`) — test money |
| Demo video | Hand-drawn story scenes + **real screen recordings** of the live app and its real devnet transactions. The native courier app screens are an illustration (labelled in the video); the Google sign-in popup itself is not shown |
| Fiat on/off-ramps, courier company integrations, disputes | Roadmap |

## Trust model & known limitations
| Actor | Can | Cannot |
|---|---|---|
| Backend / relayer | create orders (records buyer/seller/courier), cancel (refunds the buyer), pay fees | send escrowed funds anywhere except the recorded seller/courier/treasury (delivery) or buyer (refund/cancel); confirm a delivery without the buyer's QR |
| Seller | request a cancel | take the money without the buyer's QR |
| Buyer | refund after the deadline | refund before the deadline while the order is in transit |
| Courier | confirm with the QR | anything without the QR |

- The backend records the buyer/seller addresses at order creation (roadmap: buyer-signed order creation).
- Seller cancel trusts the address sent by the logged-in Pollar client (MVP; roadmap: server-side session verification).
- After the QR is scanned the order is final — like cash on delivery (roadmap: dispute window).
- Devnet only; USDC is test money.

## Run it
**Use the live app:** open https://verityx-protocol.vercel.app → **Sell** to create a link → open it in another browser/profile as the buyer → log in with Google → fund the buyer with devnet USDC from https://faucet.circle.com (Solana Devnet) → **Pay** → open **Deliver** on a phone and scan the QR.

**Install the courier app:** download [verityx-courier.apk](https://github.com/AbdoViper23/VerityX/releases/latest/download/verityx-courier.apk) on an Android phone with an MWA wallet (Phantom/Solflare on devnet), or on an emulator with the Fake Wallet (`npx solana-mobile@latest device install fakewallet`).

**Build from source** — prereqs: Rust, Solana CLI 4.1.x, Anchor 1.2.x (`avm`), Node 22.
```sh
# program
npm install && npm test                 # 12 tests on localnet (short-deadline build)
npm run deploy:devnet                   # rebuilds without short-deadline, deploys
npx tsx scripts/init-config.ts          # Config PDA (idempotent)

# web app
cd app && cp .env.example .env.local    # Pollar key, Supabase, RPC, relayer keypair path
npm install && npm run dev              # https://localhost:3000

# end-to-end golden path against a running app (real devnet transactions)
BASE=https://localhost:3000 npx tsx scripts/e2e-api.ts

# courier app (Android)
cd mobile && npm install && npx expo run:android   # or: GitHub Actions builds the APK
npx tsx scripts/demo-seed.ts /tmp/order.json      # (repo root) funded order on production
cd mobile && npx tsx scripts/e2e-courier.ts /tmp/order.json   # courier-app e2e on devnet
```

## Repo layout
```
programs/verityx_escrow/   Anchor program (Rust)
tests/                     Anchor tests (TypeScript, localnet)
app/                       Next.js 16 app: pages, API routes, relayer, Pollar UI
mobile/                    VerityX Courier — native Android app (Expo, Mobile Wallet Adapter)
scripts/                   init-config, e2e-api (golden path), demo-seed, fund-demo
supabase/migrations/       database schema
.github/workflows/         APK build
docs/                      product, architecture, program spec, Pollar research, plan
```

## Roadmap
Cash-out through Pollar local ramps · WhatsApp Business bot that creates links · courier company integrations · dispute window with staked arbitrators · buyer-signed order creation · reputation portable across marketplaces · mainnet.

## Credits
Demo product photo: "Leather handbag by Les cuirs d'Agathe (DSC07738)" by Trougnouf (Benoit Brummer), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Leather_handbag_by_Les_cuirs_d%27Agathe_(DSC07738).jpg) (cropped). Courier app scaffolded from the official [Solana Mobile templates](https://github.com/solana-mobile/templates).

## License
MIT — see [LICENSE](LICENSE).
