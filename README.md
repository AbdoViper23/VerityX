# VerityX — escrow checkout for WhatsApp & Instagram sellers, on Solana

> **Pay strangers online like it's cash on delivery.**

Built for the **Dev3pack Global Hackathon (Solana), 27–29 Nov 2026**.

| | |
|---|---|
| **Live app** | https://verityx-protocol.vercel.app |
| **Demo video** | _TBD_ |
| **Program (devnet)** | [`GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e`](https://explorer.solana.com/address/GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e?cluster=devnet) |
| **Courier app (Android)** | `mobile/` — native Expo app, Mobile Wallet Adapter · APK: _TBD_ |

## The problem
Millions of people sell through WhatsApp and Instagram DMs. Buyers won't prepay strangers (scams are common); sellers won't ship first (buyers vanish). So everything becomes **cash on delivery**: couriers carry cash, deliveries fail, and a good seller has no portable reputation.

## The solution
VerityX turns any chat into a protected checkout:

1. **Seller creates a link** in 20 seconds and shares it on WhatsApp (rich link preview).
2. **Buyer pays in USDC** after logging in with **Google or email via Pollar** — no seed phrase, no wallet app, no gas token.
3. **The money is locked in an on-chain escrow**, not sent to the seller. The buyer sees "Your money is protected" and gets a **delivery QR**.
4. **At the door the buyer inspects the item, then shows the QR.** The courier scans it (web page or the native Android courier app).
5. **One atomic Solana transaction** pays the seller, pays the courier, takes a 1.5% platform fee, returns any overpayment and bumps the seller's **on-chain reputation**.
6. **Not delivered before the deadline?** The buyer taps "Get my money back" and the whole escrow returns to them — no support ticket, no middleman.

## Architecture
```mermaid
flowchart LR
  subgraph Phones
    S[Seller /sell]
    B[Buyer /p/:listing · /o/:order]
    C[Courier /courier or Android app]
  end
  subgraph Vercel["Next.js on Vercel"]
    API[API routes]
    R[Relayer keypair: fee payer + config.authority]
  end
  DB[(Supabase: listings + order mirror)]
  P[Pollar: Google/email login, embedded Solana wallet, USDC transfer]
  subgraph Devnet["Solana devnet"]
    PG[verityx_escrow program]
    V[(Order PDA + USDC vault)]
    SP[(SellerProfile PDA)]
  end
  S & B --> P
  B -- "USDC to order vault" --> V
  S & B & C --> API --> DB
  API -- "create / mark_funded / refund / cancel" --> R --> PG
  C -- "confirm_delivery signed with the QR key" --> PG
  PG --- V & SP
```

**Key design decisions**
- **The buyer never signs a program instruction.** Pollar's embedded wallet does plain USDC transfers, so the buyer just sends `total` USDC to the order's vault; the program verifies the balance (`mark_funded`).
- **Delivery key instead of a numeric code.** The buyer's browser generates an ephemeral ed25519 keypair; only its public key is stored in the order. The QR carries the secret (in the URL fragment, never sent to our server). `confirm_delivery` requires that key as a **signer** — unguessable, and the server can't confirm a delivery without it.
- **Atomic settlement.** Fee → treasury, price − fee → seller, courier fee → courier, excess → buyer, vault closed, reputation +1, status = Delivered — all in one instruction.
- **On-chain is the source of truth** for money and status; Supabase only stores listing metadata and a mirror for fast lists.

## Why Solana
- **Sub-cent fees** make escrow viable for a $10 order.
- **One atomic transaction** splits seller / courier / platform and updates reputation — all-or-nothing.
- **Programmable refunds**: after the deadline anyone can trigger the refund; funds can only go back to the recorded buyer.
- **Portable reputation**: delivered / expired / cancelled counts and volume live in a `SellerProfile` PDA any marketplace can read.

## Pollar integration (Pollar Payments track)
| What | Where |
|---|---|
| Google / email login, embedded Solana wallet (`login`, `openLoginModal`, `createWallet`) | `app/components/pollar.tsx` (`LoginGate`) |
| Buyer payment: `sendPayment({ chain: 'SOLANA', destination: orderPda, amount, mint: USDC })` | `app/app/p/[listingId]/checkout.tsx` |
| Seller payouts land in the seller's Pollar wallet; balance + "Add funds" (`refreshWalletBalance`, `openReceiveModal`) | `app/components/pollar.tsx` (`AccountChip`) |
| Research spike (APIs verified from `@pollar/core` 0.12 types) | `app/app/spike/`, `docs/04_POLLAR.md` |

Roadmap: seller cash-out through Pollar's local ramps (LATAM first).

## Native courier app (Solana Mobile / Seeker)
`mobile/` is a native Android app built from the official `expo-kit-wallet` template (`npx solana-mobile create`). The courier **connects their own wallet with Mobile Wallet Adapter**, scans the buyer's QR with the phone camera, and **signs and pays `confirm_delivery` with their wallet** — the server only builds the transaction (courier wallet as fee payer) and the app adds the delivery-key signature before handing it to the wallet. It keeps the template's wallet tab (balance, `.skr` domain, Seeker Genesis badge).

## The program — `verityx_escrow` (Anchor 1.2, `token_interface`)
| Instruction | Who | What |
|---|---|---|
| `initialize_config(fee_bps)` | admin | Config PDA: authority (relayer), treasury, USDC mint, fee (≤ 10%) |
| `update_config` | admin | change authority / treasury / fee |
| `create_order(order_id, price, courier_fee, deadline, delivery_key, courier?)` | authority | Order PDA + vault ATA + SellerProfile (init-if-needed) |
| `mark_funded()` | anyone | Created → Funded once `vault ≥ total` |
| `confirm_delivery()` | **delivery key** signs (+ any fee payer) | atomic payout, close vault, reputation +1 |
| `refund()` | anyone, **after deadline** | whole vault → buyer |
| `cancel_order()` | authority (seller-requested) | whole vault → buyer |

**Security invariants (tested):** funds leave the vault only to ATAs of owners recorded in the order/config (the relayer can't substitute accounts); `confirm_delivery` fails without the delivery-key signature; refund fails before the deadline; cancel is authority-only; no instruction works twice; partial deposits can't be marked funded; wrong mint rejected; checked math everywhere. `/api/relay` co-signs only a byte-identical `confirm_delivery` for the order, rejects priority fees and any extra instruction or account.

## What's real
| Feature | Status |
|---|---|
| Escrow, payouts, refunds, cancel, reputation | ✅ real devnet transactions (`verityx_escrow`) — see links below |
| Buyer login + USDC payment | ✅ Pollar (Google / email, embedded wallet, devnet USDC) |
| Delivery QR + courier confirm (web) | ✅ ephemeral delivery key, relayer pays the fee after validation |
| Native Android courier app | ✅ MWA connect + sign-and-send of `confirm_delivery` |
| Listings / order list | Supabase mirror; on-chain state is authoritative |
| USDC | Circle devnet USDC (`4zMMC9…DncDU`) — test money |
| Fiat on/off-ramps, courier company integrations, disputes | roadmap |

**Devnet transactions from the end-to-end run against production** (`scripts/e2e-api.ts`):
create [5AAZKn…](https://explorer.solana.com/tx/5AAZKnjufTjLTrBnB4R3SMJEowdJRpJnWVNMdgF7MqpVJEr6f42Nggupsfcosui91UoLDg6tiXnmr4PTfaAaqwXz?cluster=devnet) ·
fund [3NNv9e…](https://explorer.solana.com/tx/3NNv9eGZte5gnMXjYgS78JSkfdJZ4GiWbN7ugEE8pUCx5STQrhrriMes1GjM2XGGRgci6WEtRGgh6pikTpNpeDyB?cluster=devnet) ·
confirm (seller +0.985, courier +0.20, treasury +0.015) [32K4Qg…](https://explorer.solana.com/tx/32K4QGcnwtNZUEiwMV3GzYKsogSaoxryexHPz1uwJ58TwzjDu5yugTUZTxJzeaVhBn17j5LVmDSZGzCZZSvdn6ar?cluster=devnet) ·
refund after deadline [433dAZ…](https://explorer.solana.com/tx/433dAZQ6CGBzZUqekhw5wuHnw1iYGES6QcZVbQYrsnwv5thJXAr2bdwpePiPvhG3CX7k1X3jSi9MJJxi5gMCwEXF?cluster=devnet)

## Trust model & known limitations
| Actor | Can | Cannot |
|---|---|---|
| Backend / relayer | create orders (records seller/buyer/courier), cancel (refunds buyer), pay fees | send escrowed funds anywhere except the recorded seller/courier/treasury (delivery) or buyer (refund/cancel); confirm a delivery without the buyer's QR |
| Seller | request cancel | take the money without the buyer's QR |
| Buyer | refund after the deadline | refund before the deadline while the order is in transit |
| Courier | confirm with the QR | anything without the QR |

- The backend records the buyer/seller addresses at order creation (roadmap: buyer-signed order creation).
- Seller cancel trusts the address sent by the logged-in Pollar client (MVP; roadmap: server-side session verification).
- After the QR is scanned the order is final — same as cash on delivery (roadmap: dispute window).

## Repo layout
```
programs/verityx_escrow/   Anchor program (Rust)
tests/                     Anchor tests (TypeScript, localnet)
app/                       Next.js 16 app: pages, API routes, relayer, Pollar UI
mobile/                    Native Android courier app (Expo, Mobile Wallet Adapter)
scripts/                   init-config, fund-demo, e2e-api (golden path on devnet)
supabase/migrations/       DB schema
docs/                      design docs
```

## Run locally
Prereqs: Rust, Solana CLI 4.1.x, Anchor 1.2.x (`avm`), Node 22.

```sh
# program
npm install && npm test                 # anchor test --validator legacy (short-deadline build)
npm run deploy:devnet                   # rebuilds without short-deadline, deploys
npx tsx scripts/init-config.ts          # Config PDA (idempotent)

# web app
cd app && cp .env.example .env.local    # fill in Pollar key, Supabase, RPC, relayer keypair path
npm install && npm run dev              # https://localhost:3000

# end-to-end check against a running app (real devnet txs)
BASE=https://localhost:3000 npx tsx scripts/e2e-api.ts

# courier app (Android)
cd mobile && npm install && npx expo run:android
```

## Credits
Demo product photo: "Leather handbag by Les cuirs d'Agathe (DSC07738)" by Trougnouf (Benoit Brummer), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Leather_handbag_by_Les_cuirs_d%27Agathe_(DSC07738).jpg) (cropped).

## License
MIT — see [LICENSE](LICENSE).
