# PROGRESS (keep short; update after each milestone)

Last update: Sun 29 Nov 2026 · repo: github.com/AbdoViper23/VerityX (public)

## Links
- Demo video (2:31): https://youtu.be/nOu1OcX57Vs
- Live app: https://verityx-protocol.vercel.app (Vercel, auto-deploys from `main`, root `app/`)
- Program: `GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e` (devnet) · Config PDA `3Qo6k9H7eM44L94yWhBcZ3ECnCfQzFHBzNhUkdgoFJQD` · fee 150 bps
- Courier APK: https://github.com/AbdoViper23/VerityX/releases/latest (`courier-v0.1.0`, built by GitHub Actions)

## Status
- [x] M0 Setup — Anchor 1.2.2 / Solana 4.1.2, Next.js, Vercel, Supabase (`verityx`, migrated), Helius devnet RPC, Pollar key
- [x] M1 Pollar spike — `sendPayment` to an off-curve **Order PDA** works; Pollar's sponsor pays the fee ([tx](https://explorer.solana.com/tx/4jTHSDJUNSipZvttdoQA8gEM8QKHXLjtnEEqjZW9D2rYFDZ8dQWMrZYAe5HqW6kwNJ7t6yLLe8NNTJJTvSEHJDpb?cluster=devnet))
- [x] M2 Program — 7 instructions, 12 tests green (`npm test`)
- [x] M3 App + API — /sell, /p, /o, /courier, seller dashboard; `/api/relay` validation (rejects missing delivery sig, priority-fee drain, redirected payout)
- [x] M4 End-to-end on production — Google login → Pollar pay → escrow → QR → atomic payout; expiry refund; seller cancel
- [x] M5 Polish — seller dashboard + "My links", buyer "My orders", already-paid detection, OG previews
- [x] M5b Solana Mobile — `mobile/` VerityX Courier (expo-kit-wallet): MWA connect, camera QR, courier signs and sends `confirm_delivery`; APK released; automated e2e of the app's delivery code on devnet 11/11 ([tx](https://explorer.solana.com/tx/Fg5VWkT5PV6pH5RCcmPyc8ieHmmqbs5rYg7pyiCgHQtSGGYUd2wvezYdx2DMCm8SQSvhroBoZPcz6GVmYHyx2gz?cluster=devnet)); physical-phone run skipped (time)
- [x] M6 Video + README · `/spike` hidden in production (404 unless `ENABLE_SPIKE=1`) · git history scanned, no secrets
- [ ] M7 Submitted

## Demo-video transactions (devnet)
create [3mw7cQ…](https://explorer.solana.com/tx/3mw7cQbDnVvyqT2Cxbt9YkAVCBvXN7qzEjJSpoqAH4uK2hYfQxLfv5hv2K5cjubn4eqxcZDt9uMXNsDcB1EvhEC3?cluster=devnet) ·
fund [4nBwzL…](https://explorer.solana.com/tx/4nBwzL4zh7UeKxGHke6A8KmSM6G7Swp3RUvqrJwGDvfgKNZLsDe828GuGm4c2NEH8UzMdp5Xp4mf4CFkdjSag4ZJ?cluster=devnet) ·
confirm (seller +11.82, courier +1.50, fee +0.18) [2RdQMH…](https://explorer.solana.com/tx/2RdQMHmzBkynof6V64C8yo9EL39EJNMq9pVgnydpJsp1RePoFzqX9BwXeN2x1hjApNnswP1Nqux2Gf8P8CzGQrju?cluster=devnet) ·
refund [2hRC4W…](https://explorer.solana.com/tx/2hRC4WJRhHeZT8Su7uC2ZJq72sUtHAdeMGCxcv7WN2oYGVedM7guMumvB8AFZ5HxhAsU4g94XitSbz9AUfS3Qdf5?cluster=devnet)

Earlier API golden path on production (`scripts/e2e-api.ts`): create [5AAZKn…](https://explorer.solana.com/tx/5AAZKnjufTjLTrBnB4R3SMJEowdJRpJnWVNMdgF7MqpVJEr6f42Nggupsfcosui91UoLDg6tiXnmr4PTfaAaqwXz?cluster=devnet) · confirm [32K4Qg…](https://explorer.solana.com/tx/32K4QGcnwtNZUEiwMV3GzYKsogSaoxryexHPz1uwJ58TwzjDu5yugTUZTxJzeaVhBn17j5LVmDSZGzCZZSvdn6ar?cluster=devnet) · refund [433dAZ…](https://explorer.solana.com/tx/433dAZQ6CGBzZUqekhw5wuHnw1iYGES6QcZVbQYrsnwv5thJXAr2bdwpePiPvhG3CX7k1X3jSi9MJJxi5gMCwEXF?cluster=devnet)

## Remaining before submission
- Submission form (tracks: Best App Overall, Pollar Payments, Solana Mobile)
- Optional: run the courier app on a physical phone

## Pollar findings (`@pollar/core` / `@pollar/react` 0.12)
- Login: `usePollar().login({ provider: 'google' | 'email' })` / `openLoginModal()`; Solana address from `wallets` (`chain === 'SOLANA'`). Dashboard needs both **Allowed origins** and **Allowed redirect URIs**.
- Payment: `sendPayment({ chain: 'SOLANA', destination, amount /* base units */, mint })` — embedded wallets only; sponsored fee; **works with an off-curve PDA owner** (Pollar resolves/creates its ATA). This is why the buyer never signs a program instruction.
- `signSolanaTransaction` is for external wallets only → not used.

## Decisions log
- Toolchain: Anchor 1.2.2 + Solana 4.1.2. Tests run with `--validator legacy` + `short-deadline` feature.
- Treasury = dedicated keypair `8AR9jzUWJHmkuKLMscKAuZxpP4pMHfUquDkTvomtGvbe`.
- Relay hardening beyond spec: only `SetComputeUnitLimit` ≤ 400k allowed (no `SetComputeUnitPrice`).
- Native courier app pays its own fee (`feePayer` = courier wallet in `POST /api/orders/:id/confirm-tx`), so MWA signs a normal transaction and the relayer is not involved.
- Public keys: deployer/admin `Bp9kQXWF651rXs1X1TkZYFCHEyxTB1qbPVH79zRHz3Qn`, relayer/authority `AM9pdNNE4d5wMSpa6BCXxH6Tpz4eUiooB72c4Mat3Fe9`.

## Known issues / limitations
- This dev machine takes ~6 s per new TLS handshake → server/scripts use an undici keep-alive pool + retries, and confirm over HTTP polling (no WebSocket).
- Devnet faucet rate-limits CLI airdrops → use https://faucet.solana.com; USDC from https://faucet.circle.com.
- Local Android emulator + Gradle exhausts this laptop's RAM → APKs are built on GitHub Actions.
