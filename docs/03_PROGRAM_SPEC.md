# 03 — Anchor program spec: `verityx_escrow`

Anchor **1.2.x**, `anchor_spl::token_interface` (`InterfaceAccount<Mint>`, `InterfaceAccount<TokenAccount>`, `Interface<TokenInterface>`, `transfer_checked`, `close_account`). Use `init_if_needed` (enable the `init-if-needed` feature on `anchor-lang`). Keep it one program, one file per instruction under `instructions/`.

## Constants
- `MAX_FEE_BPS = 1_000` (10%)
- `MAX_DEADLINE_SECS = 30 * 24 * 3600`
- `MIN_DEADLINE_SECS = 60` (demo mode allows 2-minute deadlines)

## Accounts

### `Config` — PDA seeds `["config"]`
| field | type | note |
|---|---|---|
| admin | Pubkey | can update config |
| authority | Pubkey | relayer; may create/cancel orders |
| treasury | Pubkey | wallet owner of the fee ATA |
| mint | Pubkey | USDC mint accepted |
| fee_bps | u16 | e.g. 150 = 1.5% |
| bump | u8 | |

### `Order` — PDA seeds `["order", order_id]` (`order_id: [u8; 16]`, a UUID v4's bytes)
| field | type | note |
|---|---|---|
| order_id | [u8;16] | |
| seller | Pubkey | payout owner |
| buyer | Pubkey | refund owner (buyer's Pollar wallet address) |
| courier | Pubkey | `Pubkey::default()` = none (courier fee goes to seller) |
| mint | Pubkey | copy of config.mint at creation |
| price | u64 | item price, base units |
| courier_fee | u64 | delivery fee, base units |
| platform_fee | u64 | computed at creation: `price * fee_bps / 10_000` (checked math) |
| total | u64 | `price + courier_fee` — what the buyer must deposit |
| delivery_key | Pubkey | ephemeral key from the buyer's browser |
| created_at | i64 | |
| deadline | i64 | unix ts |
| funded_at | i64 | 0 until funded |
| settled_at | i64 | 0 until delivered/refunded/cancelled |
| status | OrderStatus (u8 enum) | Created=0, Funded=1, Delivered=2, Refunded=3, Cancelled=4 |
| bump | u8 | |

Vault = **associated token account** of (`mint`, owner = Order PDA). Created in `create_order` (`associated_token::mint = mint, associated_token::authority = order`).

### `SellerProfile` — PDA seeds `["seller", seller]`
| field | type |
|---|---|
| seller | Pubkey |
| delivered_count | u32 |
| refunded_count | u32 (expired after being funded) |
| cancelled_count | u32 |
| volume | u64 (sum of `price` of delivered orders) |
| bump | u8 |

## Instructions

### `initialize_config(fee_bps: u16)`
Signers: `admin` (payer). Accounts: `config` (init), `authority` (Unchecked), `treasury` (Unchecked), `mint`, system_program.
Checks: `fee_bps <= MAX_FEE_BPS`.

### `update_config(authority: Option<Pubkey>, treasury: Option<Pubkey>, fee_bps: Option<u16>)`
Signer: `admin` (`has_one = admin`). Mint is NOT updatable (keep simple).

### `create_order(order_id: [u8;16], price: u64, courier_fee: u64, deadline: i64, delivery_key: Pubkey, courier: Option<Pubkey>)`
Signer: `authority` (payer; `constraint = authority.key() == config.authority @ Unauthorized`).
Accounts: `config`, `seller` (Unchecked), `buyer` (Unchecked), `mint` (`address = config.mint`), `order` (init, seeds), `vault` (init ATA, authority = order), `seller_profile` (init_if_needed, seeds), token_program, associated_token_program, system_program.
Checks: `price > 0`; `now + MIN_DEADLINE_SECS <= deadline <= now + MAX_DEADLINE_SECS`; checked math for fee/total; `delivery_key != Pubkey::default()`; `seller != buyer`.
Effects: fill Order (status=Created; `courier = courier.unwrap_or_default()`). Emit `OrderCreated`.

### `mark_funded()`
Signer: any `payer` (relayer in practice). Accounts: `order` (mut), `vault` (`associated_token::mint = order.mint, associated_token::authority = order`).
Checks: `status == Created`; `vault.amount >= order.total` else `InsufficientDeposit`.
Effects: status=Funded, funded_at=now. Emit `OrderFunded`.

### `confirm_delivery()`  ← the atomic heart
Signers: `delivery_signer` (`constraint = delivery_signer.key() == order.delivery_key @ WrongDeliveryKey`), `payer` (mut; pays ATA init if needed — the relayer).
Accounts: `config`, `order` (mut), `vault` (mut, ATA of order), `mint`,
owner accounts (all `UncheckedAccount`, needed because ATA `init_if_needed` requires the owner's AccountInfo):
`seller_owner` (`address = order.seller`), `treasury_owner` (`address = config.treasury`), `buyer_owner` (`address = order.buyer`), and **optional** `courier_owner: Option<UncheckedAccount>` (`address = order.courier @ WrongCourier`);
`seller_token` (init_if_needed, payer, `associated_token::authority = seller_owner`),
**optional** `courier_token: Option<InterfaceAccount<TokenAccount>>` (init_if_needed, `associated_token::authority = courier_owner`). Rule in the handler: if `order.courier != Pubkey::default()` both optional accounts are required (else `WrongCourier`) and `courier_fee` goes to `courier_token`; if there is no courier, they must be `None` and `courier_fee` is added to the seller transfer,
`treasury_token` (init_if_needed, `associated_token::authority = treasury_owner`),
`buyer_token` (init_if_needed, `associated_token::authority = buyer_owner`) — only receives overpayment,
`seller_profile` (mut, seeds `["seller", order.seller]`), `authority_receiver` (mut, `address = config.authority`, receives vault rent), token_program, associated_token_program, system_program.
Checks: `status == Funded` (confirmation after deadline is allowed while still Funded — first of confirm/refund wins).
Effects (all in one ix, using order PDA signer seeds `["order", order_id, [bump]]`):
1. `transfer_checked(vault → treasury_token, platform_fee)` (skip if 0)
2. `transfer_checked(vault → seller_token, price - platform_fee)`
3. `transfer_checked(vault → courier_token, courier_fee)` (skip if 0; if no courier, this amount was already included in step 2)
4. reload vault; if `vault.amount > 0` → transfer remainder to `buyer_token`
5. `close_account(vault → authority_receiver)`
6. `seller_profile.delivered_count += 1; volume += price` (checked)
7. status=Delivered, settled_at=now. Emit `OrderDelivered { order_id, seller, courier, price, courier_fee, platform_fee }`.

### `refund()`
Signer: any `payer` (relayer in practice; the buyer needs no SOL).
Accounts: `config`, `order` (mut), `vault` (mut), `mint`, `buyer_token` (init_if_needed, authority = order.buyer), `seller_profile` (mut), `authority_receiver` (mut, `address = config.authority`), programs.
Checks: `status == Created || status == Funded`; `now > order.deadline` else `DeadlineNotReached`.
Effects: transfer whole vault balance → buyer_token (skip if 0); close vault; if previous status was Funded → `refunded_count += 1`; status=Refunded; settled_at=now. Emit `OrderRefunded`.

### `cancel_order()`
Signer: `authority` (backend calls it after verifying the seller's session).
Same accounts as `refund`. Checks: `status == Created || status == Funded`. Effects: refund whole vault to buyer; close vault; `cancelled_count += 1`; status=Cancelled. Emit `OrderCancelled`.

## Errors (`#[error_code] VerityXError`)
`FeeTooHigh, InvalidAmount, InvalidDeadline, InvalidDeliveryKey, SameBuyerSeller, Unauthorized, InvalidStatus, InsufficientDeposit, WrongDeliveryKey, DeadlineNotReached, WrongCourier, MathOverflow, WrongMint, DuplicateParticipant`

**Implementation notes (as built):** `create_order` also rejects `seller`/`buyer` == `config.treasury` and a courier equal to seller/buyer/treasury (`DuplicateParticipant`), because Anchor 1.x rejects duplicate mutable accounts and such an order could never settle. `cancel_order` sends vault rent to the signing `authority` (no separate `authority_receiver`). `refund`/`cancel_order` take a `buyer_owner` (address = `order.buyer`) for the buyer ATA `init_if_needed`.

## Events
`OrderCreated, OrderFunded, OrderDelivered, OrderRefunded, OrderCancelled` — each includes `order_id`, relevant pubkeys/amounts and timestamp. The app can rely on fetching accounts instead of parsing events if short on time.

## Security invariants (write tests for each)
1. Funds leave the vault only to: treasury/seller/courier/buyer(excess) on delivery; buyer on refund/cancel. Destination ATAs are constrained to owners recorded in `order`/`config` — the relayer cannot substitute accounts.
2. `confirm_delivery` fails without a signature from `order.delivery_key`.
3. `refund` fails before the deadline; `cancel_order` fails for non-authority signers.
4. No instruction works twice (status machine: Created→Funded→Delivered | Created/Funded→Refunded/Cancelled).
5. `mark_funded` fails if the vault holds less than `total`.
6. Wrong mint is rejected (`address = config.mint`, `order.mint`).
7. All arithmetic is checked.

## Tests (`tests/verityx_escrow.ts`, run with `anchor test` on localnet)
Setup: create a 6-decimals test mint, mint to a buyer, init config (fee 150 bps), relayer = provider wallet.
- happy path: create → transfer total to vault → mark_funded → confirm (delivery key signs) → balances: seller = price − fee, courier = courier_fee, treasury = fee; profile.delivered_count=1; vault closed.
- overpayment returns excess to buyer.
- confirm with wrong key → `WrongDeliveryKey`.
- mark_funded with partial deposit → `InsufficientDeposit`.
- refund before deadline → `DeadlineNotReached`; refund after deadline → buyer gets everything back. To keep tests fast, build tests with a cargo feature `short-deadline` that sets `MIN_DEADLINE_SECS = 2`; create an order with a 3-second deadline, sleep 4s, then refund. (Production/devnet build keeps 60s.)
- cancel by non-authority → `Unauthorized`; cancel by authority refunds buyer.
- double confirm / confirm after refund → `InvalidStatus`.

## Scripts
- `scripts/init-config.ts`: reads env (`VERITYX_FEE_BPS`, `TREASURY_PUBKEY`, `USDC_MINT`, relayer keypair) and calls `initialize_config` on devnet. Idempotent (skip if exists).
- `scripts/fund-demo.ts`: airdrop SOL to relayer; print instructions to get devnet USDC from https://faucet.circle.com for buyer wallets.
