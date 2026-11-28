# PROGRESS (keep short; update after each milestone)

Last update: Sat 28 Nov ~22:45 Cairo · project renamed Amana → **VerityX** · repo: github.com/AbdoViper23/VerityX

## Status
- [~] M0 Setup — repo + GitHub remote, Anchor, Next.js, Vercel project `verityx`, `.env.local`, devnet SOL done. Pending: Supabase, Pollar key, Helius RPC, dev-buyer USDC
- [ ] M1 Pollar spike → results below
- [x] M2 Program deployed to devnet — Program ID: `GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e` (https://explorer.solana.com/address/GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e?cluster=devnet) · Config PDA `3Qo6k9H7eM44L94yWhBcZ3ECnCfQzFHBzNhUkdgoFJQD` (init tx `3w52ErbEj8C4Bk2KzBfgjmRommr5hzaSM6r6eZYivXo7gePfyhgMNqUHTDLR9wYeY4iy14vm6y53bFkT4onqGc8M`) · fee 150 bps · 12 tests green
- [x] M3 App + API — routes, /api/relay validation, pages /sell /p /o /courier. **Golden path verified on devnet** via `scripts/e2e-api.ts` (seller +0.985, courier +0.20, treasury +0.015; relay rejected missing sig / priority-fee / redirected payout):
  create [5S4832…](https://explorer.solana.com/tx/5S4832uGTgUrm4mnztQneFCswgfkgEkedRfcys6xS3S1PxYkuAVh8QXUToKGoehrVNXrnNyXQJMFH8DHhniHWSK9?cluster=devnet) · fund [3mAMy6…](https://explorer.solana.com/tx/3mAMy64runkPhxUZwGny3b9ChaCSuzZ3BJ8CnEhXFM63ZVR6CdMHtbrTej9sBw1NzRmJ6c9JkNKtfA77qLtpZQAt?cluster=devnet) · confirm [4aAgmn…](https://explorer.solana.com/tx/4aAgmnP5veGLXFek7JHkNXncMVmjfxq4cEHUczgCqmdohqhhk8EpvA2U1iLVKysYf1PcoKcRDB7YzSoTqAivvY6J?cluster=devnet) · refund [1eYo3W…](https://explorer.solana.com/tx/1eYo3Wedk9BNUBZ6pc9aRP3uignAtA582oq2VGVaxeZvtkXDM37cD699AjBmUDY2fPv5HiXeqi2tPxQUnCRStkU?cluster=devnet)
- [~] M4 End-to-end on Vercel — https://verityx-protocol.vercel.app (auto-deploys from GitHub `main`, root `app/`), Supabase project `verityx` migrated. **API golden path green on production**: create [5AAZKn…](https://explorer.solana.com/tx/5AAZKnjufTjLTrBnB4R3SMJEowdJRpJnWVNMdgF7MqpVJEr6f42Nggupsfcosui91UoLDg6tiXnmr4PTfaAaqwXz?cluster=devnet) · fund [3NNv9e…](https://explorer.solana.com/tx/3NNv9eGZte5gnMXjYgS78JSkfdJZ4GiWbN7ugEE8pUCx5STQrhrriMes1GjM2XGGRgci6WEtRGgh6pikTpNpeDyB?cluster=devnet) · confirm [32K4Qg…](https://explorer.solana.com/tx/32K4QGcnwtNZUEiwMV3GzYKsogSaoxryexHPz1uwJ58TwzjDu5yugTUZTxJzeaVhBn17j5LVmDSZGzCZZSvdn6ar?cluster=devnet) · refund [433dAZ…](https://explorer.solana.com/tx/433dAZQ6CGBzZUqekhw5wuHnw1iYGES6QcZVbQYrsnwv5thJXAr2bdwpePiPvhG3CX7k1X3jSi9MJJxi5gMCwEXF?cluster=devnet). Pending: real phone test with Pollar login/pay (confirms spike step D).
- [ ] M5 Polish
- [ ] M6 Video + README — Video: `TBD`
- [ ] M7 Submitted

## Pollar spike results (page: `/spike`, `@pollar/core`/`react` 0.12.0)
Status: **code research done; live run blocked — `app/.env.local` / `NEXT_PUBLIC_POLLAR_API_KEY` not provided yet.**
- A login/address: API = `usePollar().login({provider:'google'|'email'…})` / `openLoginModal()`; Solana address = `wallets.find(w => w.chain === 'SOLANA')?.address` (or `useChains().primaryAddress`). `createWallet()` if provisioning is ON_DEMAND. Live: _pending_
- B token/mint shown: balances via `refreshWalletBalance()` → `walletBalance.data.balances[]` (`chain`, `code`, `issuer` = mint, `decimals`, `sponsored`); `null` balance = unreadable. Spike also reads RPC token accounts to compare mints. Live: _pending_
- C programmatic transfer: **exists** — `sendPayment({ chain:'SOLANA', destination, amount /*base units string*/, mint })` → `POST /v3/wallet/solana/transfer` (single server-side call, **embedded/Google/email wallets only**). Fee fronted by app GAS wallet when the token is marked sponsored; README says token accounts are created for the recipient. Returns `SubmitOutcome {status, hash}`. `<SendModal>` takes only `onClose` (no prefill). Live: _pending_
- D off-curve recipient: unknown from types (no `allowOwnerOffCurve` option). Spike sends 0.01 USDC to (a) a PDA owner, (b) its ATA, and prints owner/token-account deltas from the parsed tx. ⚠️ (b) can strand funds if Pollar derives an ATA *of the ATA* — only test with 0.01. Live: _pending_
- E arbitrary signing: `client.signSolanaTransaction(base64)` exists but is documented for **external (SIWS/Phantom) wallets only** ("throws when the session has no external Solana wallet"). Embedded wallet: expected **no**. Live: _pending_
- solawise reference: Pollar for email login + modals (send/receive/balance/history/ramps); custom Anchor ixs signed with **Phantom**; no programmatic `sendPayment`. Uses publishable test-mode key, Solana "testnet" in dashboard = devnet, Circle devnet USDC mint, allowed origin `http://localhost:3000`.
- Decision (provisional, confirm after live run): buyer pays with `sendPayment` to the **Order PDA as owner** (Pollar creates/uses its ATA). If D(a) fails → pass-through deposit via relayer (decision tree). Buyer never signs program ixs (E not needed).

## Decisions log
- Toolchain: Anchor 1.2.2 + Solana 4.1.2 (recommended pair). Tests run with `--validator legacy`.
- Treasury = dedicated keypair `8AR9jzUWJHmkuKLMscKAuZxpP4pMHfUquDkTvomtGvbe` (must differ from seller/buyer).
- Relay hardening beyond spec: only `SetComputeUnitLimit` ≤ 400k allowed (no `SetComputeUnitPrice`, so the relayer can't be drained via priority fees).
- Rename: crate/IDL `verityx_escrow`, same program ID (discriminators don't depend on the program name).
- Public keys: deployer/admin `Bp9kQXWF651rXs1X1TkZYFCHEyxTB1qbPVH79zRHz3Qn`, relayer/authority `AM9pdNNE4d5wMSpa6BCXxH6Tpz4eUiooB72c4Mat3Fe9`.

## Known issues / limitations
- This dev machine's network takes ~6 s per new TLS handshake to RPC hosts → server/scripts use an undici keep-alive pool + retries, and confirm over HTTP polling (no WebSocket).
- Devnet faucet rate-limits CLI airdrops → use https://faucet.solana.com.
- `next dev --experimental-https` can't install mkcert's CA without sudo → certs generated without `-install` (`npm run certs`), browser shows a cert warning until the user runs `mkcert -install`. Note `http://localhost` is already a secure context on desktop; HTTPS matters for phones on the LAN.
