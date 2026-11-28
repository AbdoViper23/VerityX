# 05 — App spec (Next.js + API + Supabase)

Mobile-first. Buyers and couriers open everything on phones. Keep pages fast and simple; use shadcn/ui cards, big buttons, clear status badges.

## 1. Pages
| Route | Who | Content |
|---|---|---|
| `/` | all | Landing: one-line pitch, "Start selling" CTA, how-it-works (3 steps), demo link |
| `/sell` | seller | Pollar login → form: title, description, image URL (or Supabase Storage upload if time), price (USD), delivery fee, courier payout address (optional), delivery window (hours; **demo option "2 minutes"**). Submit → shows link + **Share on WhatsApp** (`https://wa.me/?text=<encoded link + text>`) + copy button |
| `/sell/orders` | seller | List of orders for this seller (Supabase mirror + on-chain status refresh), totals, reputation card, Cancel button (Created/Funded) |
| `/p/[listingId]` | buyer | Product card, price + delivery fee = total, **seller reputation badge** (from SellerProfile PDA: delivered / refunded / cancelled / volume), "How your money is protected" (3 lines), Pollar login → "Pay $X" |
| `/o/[orderId]` | buyer | Status timeline (Created → Protected → Delivered / Refunded), countdown to deadline, **delivery QR** (from localStorage; if missing: show message "open on the device you paid with"), "Download QR" image, Refund button (enabled when `now > deadline` and status Funded/Created), explorer links |
| `/courier` | courier | Camera QR scanner → shows order summary (item, seller, amount, courier fee) → "Confirm delivery" → success screen with amounts paid and explorer link |
| `/spike` | dev | Pollar spike page (delete before submission or hide) |

### OG / link preview (important for WhatsApp)
`/p/[listingId]` must export `generateMetadata` with `og:title` ("Lucía's Sneakers — $43 · Protected by VerityX"), `og:description`, `og:image` (product image or a generated `/api/og` image via `next/og`). WhatsApp shows this when the seller pastes the link.

### Buyer pay flow (client)
1. `login()` via Pollar → get Solana address.
2. Generate `Keypair.generate()` → store `{orderId?, secretKey(base58)}` in `localStorage` under `verityx:delivery:<orderId>` (write after the order id is known; keep a pending slot before).
3. `POST /api/orders` → `{orderId, orderPda, vaultAta, total, mint}`.
4. Pollar transfer of `total` to the vault (see `04_POLLAR.md` decision tree for recipient form).
5. Poll `POST /api/orders/:id/sync` every 2s (max ~60s) until status Funded → redirect `/o/:orderId`.

### QR payload
JSON → base64url: `{"v":1,"o":"<orderId uuid>","k":"<deliverySecret base58>"}`. Prefix with the app URL so a normal phone camera opens `/courier#<payload>` (hash fragment → never sent to the server in requests/logs).

## 2. API routes (`app/api/**/route.ts`, Node runtime)
| Method & path | Body | Does |
|---|---|---|
| `POST /api/listings` | listing fields + `sellerAddress` | insert listing; returns `{id, url}` |
| `GET /api/listings/[id]` | — | listing + seller reputation (fetch SellerProfile PDA; zeros if missing) |
| `POST /api/orders` | `{listingId, buyerAddress, deliveryPubkey}` | validate; compute amounts (USD → base units, 6 decimals) and deadline; new UUID; relayer sends `create_order`; insert order mirror; return `{orderId, orderPda, vaultAta, total, mint, deadline}` |
| `POST /api/orders/[id]/sync` | — | fetch Order + vault; if Created and vault ≥ total → relayer sends `mark_funded`; update mirror; return status |
| `GET /api/orders/[id]` | — | on-chain order + listing info |
| `POST /api/orders/[id]/confirm-tx` | `{deliveryPubkey}` | build `confirm_delivery` tx with `feePayer = relayer`, recent blockhash; return base64 serialized (unsigned) tx |
| `POST /api/relay` | `{tx}` | **validate** (§5) → relayer `partialSign` → send → confirm → update mirror → `{signature}` |
| `POST /api/orders/[id]/refund` | — | if `now > deadline` and status Created/Funded → relayer sends `refund` |
| `POST /api/orders/[id]/cancel` | `{sellerAddress}` | check it matches `order.seller` (MVP auth; see §6) → relayer sends `cancel_order` |
| `GET /api/sellers/[address]/orders` | — | mirror rows for the seller dashboard |

All Solana calls go through `app/lib/solana.ts` (connection from `SOLANA_RPC_URL`, relayer keypair from `RELAYER_SECRET_KEY`, typed Anchor `Program` from the IDL). Never expose the relayer key to the client.

## 3. Supabase schema (SQL migration in `supabase/migrations/001_init.sql`)
```
listings(id uuid pk default gen_random_uuid(), seller_address text not null, title text not null,
  description text, image_url text, price_usd numeric(12,2) not null, delivery_fee_usd numeric(12,2) not null default 0,
  courier_address text, delivery_window_minutes int not null default 4320, created_at timestamptz default now())
orders(id uuid pk, listing_id uuid references listings(id), seller_address text, buyer_address text,
  order_pda text, vault_ata text, total_base bigint, status text, deadline timestamptz,
  create_sig text, fund_sig text, settle_sig text, created_at timestamptz default now(), updated_at timestamptz default now())
```
Access from server routes only, with the service role key. No RLS work needed for MVP (no client access), but don't expose the service key.

## 4. Amount handling
USD price → base units: `Math.round(usd * 1_000_000)` as `BN`. Display with 2 decimals. Fee bps from Config.

## 5. Relayer validation for `/api/relay` (must implement)
Reject unless ALL hold:
- `tx.feePayer` equals relayer pubkey; the relayer signature slot is empty (we sign last).
- Instructions: optional ComputeBudget ixs + **exactly one** ix whose `programId == VERITYX_PROGRAM_ID` and whose data starts with the Anchor discriminator of `confirm_delivery`.
- That ix's accounts match what the server derives for the given `orderId` (order PDA, vault, ATAs for order.seller/courier/config.treasury/order.buyer, authority receiver). Easiest: rebuild the expected ix server-side and compare account metas + data byte-for-byte.
- The delivery signer signature is present and valid.
Rate-limit by IP (simple in-memory map is fine for a hackathon).

## 6. Auth (MVP)
Pollar session is client-side. For MVP, the server trusts the `sellerAddress` sent from a logged-in client for cancel. Mention in README as a known limitation; if time permits, verify a Pollar session token server-side (check SDK for a server verification method) or sign a nonce.

## 7. UX copy (short, reassuring)
- Pay button: "Pay $43.00 — protected until delivery"
- After funding: "Your money is safe. The seller gets paid only when you show this QR to the courier."
- Order page warning: "Check your item BEFORE showing the QR."
- Courier success: "Delivered ✓ Seller paid $39.40 · You earned $3.00"
- Refund: "Not delivered by <time>? Get your money back instantly."

## 8. Nice-to-haves (only after golden path + video are done)
Live balance widgets (seller/courier) on a split-screen demo page; confetti on delivery; Supabase Storage image upload; Spanish/Arabic toggle; seller public profile `/s/[address]`.
