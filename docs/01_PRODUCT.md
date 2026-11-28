# 01 — Product

## Name
**VerityX** — verified, trust-minimised checkout for social commerce. Tagline: *"Pay strangers online like it's cash on delivery."*

## Problem
Millions of small sellers sell through WhatsApp and Instagram DMs. Buyers are afraid to prepay (scams are common); sellers are afraid to ship first (buyers refuse or vanish). Result: cash-on-delivery everywhere, couriers carrying cash, failed deliveries, no portable seller reputation.

## Solution
An escrow payment link that behaves like cash-on-delivery, but digital:
1. Seller creates a link in 20 seconds and pastes it in the chat.
2. Buyer pays in USDC with Google/email login (Pollar) — no seed phrase, no gas token.
3. Money is locked in an on-chain escrow; buyer sees "Your money is protected" + a delivery QR.
4. Courier arrives, buyer **inspects the item first**, then shows the QR; courier scans it.
5. One atomic Solana transaction: seller gets paid, courier gets the delivery fee, platform takes a small fee, seller reputation +1.
6. Not delivered before the deadline → buyer (or anyone) triggers refund; money returns automatically.

## Users
- **Seller** (Instagram/WhatsApp shop): creates links, sees orders, gets paid, builds reputation.
- **Buyer**: pays via link, gets QR, confirms delivery, can refund after deadline.
- **Courier**: scans QR with a web page on their phone; gets paid instantly.

## Demo persona (fits Pollar's LATAM audience; can be Egyptian too)
Seller "Lucía's Sneakers" (or "Nour Handmade") selling a $40 item, $3 delivery fee.

## Core rules (product-level)
- Buyer pays **price + delivery fee** (total). Platform fee (e.g. 1.5%) is taken from the seller's price.
- **Inspect, then show the QR.** The QR is the buyer's signature that the item arrived OK. No QR → courier doesn't hand over the item.
- Refund is only possible **after the deadline** (or immediately if the seller cancels). This prevents a buyer from refunding while the courier is on the way.
- After the QR is scanned the order is final (no disputes in MVP — same as cash-on-delivery).
- Seller reputation (delivered / expired-refunded / cancelled counts, volume) is on-chain and shown on every payment page.

## Golden path (must work end-to-end on devnet)
1. Seller logs in (Pollar) → creates listing → gets link + "Share on WhatsApp" button.
2. Buyer opens link (rich WhatsApp preview) → sees product + seller reputation → logs in with Google/email (Pollar) → pays.
3. Order page shows "Protected" + delivery QR + countdown to deadline.
4. Courier page scans QR → confirm → success screen with explorer link; seller balance increases live.
5. Second order with a short deadline (demo mode: 2 minutes) → not delivered → refund button → buyer balance restored.

## Non-goals (MVP)
Disputes/arbitration after delivery, partial refunds, multi-item carts, shipping integrations, fiat ramps in the demo (mention as roadmap via Pollar ramps), mobile native app, KYC, mainnet.

## Roadmap slide (talk, don't build)
Pollar local ramps for seller cash-out (LATAM first), courier company integrations, WhatsApp Business API bot that generates links, dispute window with staked arbitrators, reputation portable across marketplaces, mainnet.
