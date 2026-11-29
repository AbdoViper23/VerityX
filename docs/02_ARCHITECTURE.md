# 02 — Architecture

## Components
```mermaid
flowchart LR
  subgraph Phone/Browser
    S[Seller UI /sell]
    B[Buyer UI /p/:listing, /o/:order]
    C[Courier UI /courier]
  end
  subgraph Vercel - Next.js
    API[API routes]
    R[Relayer keypair\nfee payer + config.authority]
  end
  DB[(Supabase Postgres\nlistings, orders mirror)]
  P[Pollar SDK + API\nlogin, Solana wallet, USDC send]
  subgraph Solana devnet
    PG[verityx_escrow program]
    CFG[(Config PDA)]
    ORD[(Order PDA + vault ATA)]
    SP[(SellerProfile PDA)]
  end
  S -- login --> P
  B -- login + pay USDC --> P
  P -- transfer USDC --> ORD
  S & B & C --> API
  API --> DB
  API -- sign as authority/fee payer --> R --> PG
  C -- partial-sign with delivery key --> API
  PG --- CFG & ORD & SP
```

## Key design decisions
1. **Pollar only does plain USDC transfers.** Evidence so far: Pollar's Solana support signs *sponsored external transfers*; arbitrary program instructions are undocumented, and one public project on the same hackathon needed Phantom for custom Anchor instructions (see `04_POLLAR.md`). So the buyer never signs a program instruction. The buyer just **sends USDC to the order's vault address**; the program verifies the balance (`mark_funded`). If the spike shows Pollar *can* sign arbitrary transactions, we can upgrade to a single buyer-signed `create+fund` tx later (not required).
2. **Relayer = backend keypair** that (a) is `config.authority`, allowed to create/cancel orders, and (b) pays fees for courier confirmations. It can never move funds to arbitrary addresses: destinations are constrained on-chain.
3. **Delivery key instead of a numeric code.** A 6-digit code hashed on-chain can be brute-forced offline by the seller in milliseconds. Instead the buyer's browser generates an **ephemeral ed25519 keypair**; only its public key is stored in the order. The QR contains `{orderId, deliverySecret}`. `confirm_delivery` requires that key as a **transaction signer**. Unguessable, no server trust needed.
4. **On-chain is the source of truth** for money and status; Supabase stores listing metadata (title, image, price) and a mirror of orders for fast listing pages.
5. **Atomic settlement**: `confirm_delivery` does seller payout + courier fee + platform fee + excess back to buyer + reputation update + status change in ONE instruction. All-or-nothing.

## Sequence — checkout and funding
```mermaid
sequenceDiagram
  participant Buyer
  participant App as Next.js API (relayer)
  participant Pollar
  participant Prog as verityx_escrow
  Buyer->>Buyer: open /p/:listingId, login via Pollar → buyerAddress
  Buyer->>Buyer: generate ephemeral deliveryKeypair (save secret in localStorage)
  Buyer->>App: POST /api/orders {listingId, buyerAddress, deliveryPubkey}
  App->>Prog: create_order(orderId, price, courierFee, deadline, deliveryPubkey) [authority signs, pays rent]
  Prog-->>App: Order PDA + vault ATA created (status=Created)
  App-->>Buyer: {orderId, vaultOwner(order PDA), vaultAta, total}
  Buyer->>Pollar: send `total` USDC to order PDA (ATA derived) / vault ATA
  Pollar-->>Buyer: tx signature
  Buyer->>App: POST /api/orders/:id/sync
  App->>Prog: mark_funded() [checks vault.amount >= total]
  Prog-->>App: status=Funded
  App-->>Buyer: "Protected" + QR {orderId, deliverySecret}
```

## Sequence — delivery and payout
```mermaid
sequenceDiagram
  participant Courier
  participant App as Next.js API (relayer)
  participant Prog as verityx_escrow
  Courier->>Courier: scan QR → orderId + deliverySecret
  Courier->>App: POST /api/orders/:id/confirm-tx {deliveryPubkey}
  App-->>Courier: unsigned tx (feePayer = relayer, ix = confirm_delivery)
  Courier->>Courier: tx.partialSign(deliveryKeypair)
  Courier->>App: POST /api/relay {serializedTx}
  App->>App: validate (fee payer, single program ix, discriminator, accounts)
  App->>Prog: relayer signs + sends
  Prog->>Prog: atomic: pay seller, courier, treasury; excess→buyer; reputation+1; status=Delivered
  App-->>Courier: success + explorer link
```

### Native courier app (Solana Mobile, `mobile/`)
Same instruction, but the courier's own wallet pays and sends it over Mobile Wallet Adapter — no relayer:
```mermaid
sequenceDiagram
  participant App as VerityX Courier (Android)
  participant W as Wallet (MWA)
  participant API as Next.js API
  participant Prog as verityx_escrow
  App->>W: connect (MWA)
  App->>App: camera scan → orderId + deliverySecret
  App->>API: POST /api/orders/:id/confirm-tx {deliveryPubkey, feePayer: courier wallet}
  API-->>App: unsigned tx (feePayer = courier wallet, ix = confirm_delivery)
  App->>App: partiallySignTransaction(deliveryKeypair)
  App->>W: signAndSendTransactions
  W->>Prog: atomic payout (destinations fixed by the order, not by the submitter)
```

## Sequence — refund / cancel
- **Expiry:** after `deadline`, anyone calls `refund` → whole vault balance → buyer ATA; status=Refunded; if the order was Funded, `seller_profile.refunded_count += 1`. In the UI the buyer presses "Get my money back" (relayer submits it so the buyer needs no SOL).
- **Seller cancel:** seller presses Cancel in dashboard → API checks the session belongs to the seller → relayer calls `cancel_order` → refund to buyer; `cancelled_count += 1`.

## Trust model (be honest in README/pitch)
| Actor | Can | Cannot |
|---|---|---|
| Relayer/backend | create orders (sets seller/buyer/courier addresses), cancel (refunds buyer), pay fees | send escrowed funds anywhere except the recorded seller/courier/treasury (delivery) or buyer (refund/cancel); confirm delivery without the buyer's delivery key |
| Seller | cancel via backend | take money without the buyer's QR |
| Buyer | refund after deadline | refund before the deadline while the order is in transit |
| Courier | confirm with the QR | anything without the QR |
Residual trust: the backend records the buyer/seller addresses at order creation (mitigation roadmap: buyer-signed order creation once the wallet can sign program instructions; seller-signed listings).

## Accounts & money flow (amounts in USDC base units, 6 decimals)
- Buyer pays `total = price + courier_fee` into vault.
- On delivery: `platform_fee = price * fee_bps / 10_000` → treasury; `price - platform_fee` → seller; `courier_fee` → courier (if courier set, else seller); `vault.amount - total` (overpayment) → buyer. Vault closed, rent → authority.
- On refund/cancel: entire vault balance → buyer. Vault closed, rent → authority. Order account is **kept** (history/receipts).

## Environments
- Solana **devnet** only. Public RPC is rate-limited → use a Helius (or similar) devnet RPC URL from env if available.
- App on Vercel (HTTPS). Local dev with `next dev --experimental-https`.
- USDC mint is configurable (Config PDA + env). Default: Circle devnet USDC `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` — **but must match the token Pollar shows in the buyer's wallet** (spike step).
