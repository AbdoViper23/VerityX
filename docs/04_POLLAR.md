# 04 — Pollar integration (research + spike)

## What Pollar is
A payments/onboarding SDK for consumer apps on **Stellar and Solana**: login (Google, GitHub, email OTP, wallets), embedded/managed wallets, send/receive, balances, history, sponsored fees, local ramps (LATAM), KYC (UI preview). Solana support is **new** (added in `@pollar/core` 0.11.0; 0.12.0 is current and has breaking changes for ramps/co-sign/custom wallet buttons). Main docs page still describes it as Stellar-first, so expect rough edges.

Sources:
- Repo: https://github.com/pollar-xyz/pollar (READMEs, `UPGRADE.md`, `CHANGELOG.md`, `docs/`)
- npm: `@pollar/core`, `@pollar/react`, `@pollar/solana-wallet-standard-adapter`, `@pollar/privy-adapter`
- Docs: https://docs.pollar.xyz
- **Reference project using Pollar on Solana devnet (it targets the same Pollar Payments / Best App Overall tracks):** https://github.com/akolobulus/solawise — study its Pollar provider setup, env vars and how it splits Pollar payment flows from Anchor instructions.

## What we know (from README / public repos)
- `new PollarClient({ apiKey: 'pk_...', storage?, walletAdapters? })`; React: `<PollarProvider>` (accepts adapters or a prebuilt client), `usePollar()` (session, `login`, `logout`, balances, tx/history state, modal entry points), `useChains()` → `{ chains, primaryChain, primaryAddress, ready }`.
- Components: `<WalletButton>`, `<SendModal>`, `<ReceiveModal>`, `<WalletBalanceModal>`, `<TxHistoryModal>`, `<EnabledAssetsModal>`, `<ChainSelect>`, `<RampWidget>`, `<KycModal>`, …
- `login({ provider })` — providers include Google, GitHub, email OTP; Solana wallets via SIWS.
- Balances: `refreshBalance()`, `getWalletBalance()`; records tagged by `chain`; `balance` may be `null` (= unavailable, not zero).
- Solana signing: README says the SDK **"signs Solana transactions for sponsored external transfers"**. No documented `signTransaction`/arbitrary-instruction API for Solana. `signMessage` is documented for Stellar (SEP-53) only.
- solawise notes: email-code auth via Pollar; Pollar wallets provisioned `ON_DEMAND` or `AT_LOGIN` (dashboard setting); uses **publishable test-mode key** and devnet; **custom Anchor instructions were signed with Phantom, not Pollar**.
- **HTTPS required** (DPoP uses `SubtleCrypto` + `crypto.randomUUID`, secure context only). Use `next dev --experimental-https` locally; deploy to Vercel early.
- Per-app config (enabled assets, wallet provisioning, sponsorship) lives in the **Pollar dashboard** — the user must set it up (see checklist below).

## Verified from `node_modules/@pollar/*` 0.12.0 types (28 Nov)
- Solana transfer: `sendPayment({ chain: 'SOLANA', destination, amount, mint })` (also on `usePollar()`), amount = integer base units as string, embedded wallets only, single server call `POST /v3/wallet/solana/transfer {to, amount, mint, idempotencyKey}` → `{signature, status, sponsored}`.
- `signSolanaTransaction(base64)` → external (SIWS) wallets only.
- `<SendModal>` props: `{ onClose }` only — cannot prefill.
- Balance records: `{ chain, code, issuer /* mint on Solana */, decimals, balance, available, sponsored }`.
- `/charges` = Pollar Pay POS (custodial pool wallet) — not usable for an on-chain escrow.

## Our integration (designed around the known limits)
| Who | Pollar role |
|---|---|
| Buyer | Login (Google/email) → Solana wallet address (`useChains().primaryAddress` or chain-specific address) → **send `total` USDC to the order vault** (programmatic transfer if available, else `<SendModal>` prefilled) → we call `mark_funded`. |
| Seller | Login (Google/email) → their Pollar Solana address is the payout `seller` in orders. Shows balance via `<WalletBalanceModal>`. |
| Courier | No Pollar required (scans QR; optional payout address). |
Buyer never signs a program instruction → works even if Pollar can only do transfers.

## §4 — SPIKE (do this first, ~60–90 min, report results to the user)
Create a throwaway page `/spike` in the Next.js app.
1. **A — Login & address:** wrap app in `<PollarProvider>` with `NEXT_PUBLIC_POLLAR_API_KEY`. Log in with Google/email. Print the Solana address. ✅ if a Solana devnet address appears.
2. **B — Token visibility:** fund that address with devnet USDC (https://faucet.circle.com, Solana devnet) and some devnet SOL. Does Pollar's balance show it? Which mint does Pollar consider "USDC" on devnet? (Check `<EnabledAssetsModal>` / balance records.) → set `USDC_MINT` accordingly.
3. **C — Programmatic transfer:** find the transfer API: `grep -ri "solana" node_modules/@pollar/core/dist/*.d.ts | grep -i -E "send|transfer"` and read `node_modules/@pollar/core/README.md`, `UPGRADE.md`. Try sending 1 USDC to an arbitrary devnet address. Is the fee sponsored (does the wallet need SOL)?
4. **D — Off-curve recipient:** create a PDA-owned ATA (e.g. via a quick script: owner = any PDA, `allowOwnerOffCurve = true`) and try sending to (a) the PDA owner address, (b) the ATA address directly. Note which works.
5. **E — Arbitrary signing (bonus):** check for any Solana `signTransaction`/`signAndSend` in the types or adapter contract (`AdapterFn`, `PollarAdapter`, `createPollarAdapterHook`). If it exists, test signing a memo instruction.
6. Write results into `docs/PROGRESS.md` and tell the user.

## Decision tree
- **A fails** → check dashboard config (Solana enabled? allowed origins include the HTTPS URL?), ask in Pollar/hackathon Telegram. Meanwhile build everything else with a local keypair "dev wallet" behind the same interface.
- **C fails but `<SendModal>` works** → open SendModal prefilled (if props allow) or show the vault address + amount with copy buttons above the modal. Slightly worse UX, still Pollar.
- **D fails for both** → fallback "pass-through deposit": buyer sends to the relayer's address with the order reference; the relayer immediately deposits into the vault and calls `mark_funded` in one transaction. Document honestly ("funds custodial for seconds").
- **E works** → optional upgrade later: buyer signs `create_order` + transfer atomically. Not needed for the demo.
- **Pollar on Solana unusable** → login with Pollar's Solana wallet-standard adapter (Phantom) so Pollar is still the auth layer, and say so in the submission.

## Pollar dashboard checklist (user does this; values go to `.secrets/SECRETS.local.md`)
- [x] Create app → copy **publishable test key** (format in 0.12 dashboards: `pub_test_…`, not `pk_`) → `NEXT_PUBLIC_POLLAR_API_KEY`
- [ ] Enable **Solana** (devnet/test mode) and the **USDC** asset
- [ ] Wallet provisioning: **AT_LOGIN** (so the buyer has an address right after login)
- [ ] Login methods: Google + email OTP
- [ ] Allowed origins / redirect URLs: `https://localhost:3000` and the Vercel URL
- [ ] Fee sponsorship for transfers (if the dashboard has it)
- [ ] Note any secret/server key (only if the SDK needs one) → server env, never `NEXT_PUBLIC_`

## Pitch angle for the Pollar track
"The buyer never sees the word *crypto*: Google login, a dollar amount, and a protection badge. Pollar is the payment rail for both sides — buyer pays, seller gets paid — and Pollar's local ramps are how sellers will cash out in LATAM (roadmap)."
