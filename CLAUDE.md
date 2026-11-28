# CLAUDE.md — VerityX (escrow checkout for WhatsApp/Instagram sellers on Solana)

You are the coding agent for **VerityX**, a hackathon project for the **Dev3pack Global Hackathon (Solana), 27–29 Nov 2026**.
Submission closes **Sunday 29 Nov 2026** (exact hour: see `.secrets/SECRETS.local.md` → `DEADLINE`; one public listing says 23:59 Dubai = 21:59 Cairo). **Time is the #1 constraint. Ship a working end-to-end demo on devnet before polishing anything.**

## One-line pitch
A seller on WhatsApp/Instagram sends a payment link. The buyer pays USDC (logging in with Google/email via **Pollar**, no crypto knowledge). Money sits in an on-chain escrow. At the door, the courier scans a **delivery QR** from the buyer's phone → one atomic transaction pays seller + courier + platform fee and bumps the seller's on-chain reputation. If nothing is delivered before the deadline, anyone can trigger a refund to the buyer.

## Read these docs (in order) before writing code
1. `docs/00_HACKATHON.md` — event facts, tracks, submission requirements (verified vs unverified)
2. `docs/01_PRODUCT.md` — users, flows, scope, non-goals
3. `docs/02_ARCHITECTURE.md` — components, sequence diagrams, trust model
4. `docs/03_PROGRAM_SPEC.md` — Anchor program: accounts, instructions, errors, events, tests (**source of truth for on-chain code**)
5. `docs/04_POLLAR.md` — Pollar SDK research, unknowns, the **spike you must run first**, fallbacks
6. `docs/05_APP_SPEC.md` — Next.js pages, API routes, Supabase schema, relayer rules
7. `docs/06_PLAN.md` — timeline, milestones, team split, cut list
8. `docs/07_DEMO_AND_SUBMISSION.md` — demo video script, README outline, submission checklist
9. `docs/08_REFERENCE.md` — versions, addresses, links, snippets
Track progress in `docs/PROGRESS.md` (update it after every milestone; keep it short).

## Stack (do not change without asking the user)
- **On-chain:** Rust + **Anchor 1.2.x** (latest stable 1.x via `avm`), Solana **devnet**. Program name `verityx_escrow`. SPL Token via `anchor_spl::token_interface` (works with Token and Token-2022).
- **App:** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, deployed on **Vercel** (HTTPS is required by Pollar).
- **Client libs:** `@anchor-lang/core` (Anchor 1.x TS package, formerly `@coral-xyz/anchor`), `@solana/web3.js` v1, `@solana/spl-token`.
- **Wallet/payments:** `@pollar/core` + `@pollar/react` (Solana support is new, v0.11+/0.12). Read `docs/04_POLLAR.md`.
- **DB:** Supabase Postgres (listings + order mirror). On-chain state is the source of truth for money and status.
- **QR:** `qrcode.react` (render), `@zxing/browser` or `html5-qrcode` (scan).

## Repo layout (target)
```
/programs/verityx_escrow/      Anchor program
/tests/                      Anchor tests (TypeScript)
/app/                        Next.js app (pages, API routes, lib)
/app/lib/anchor/             IDL + typed client helpers
/docs/                       these docs
/scripts/                    init-config, seed demo, fund wallets
```

## Commands (fill in / fix as you go)
- PATH: `~/.cargo/bin` and `~/.local/share/solana/install/active_release/bin` (not on PATH in bash by default)
- `anchor build` · `npm test` (= `anchor test --validator legacy`; surfpool is not installed) · `anchor deploy --provider.cluster devnet`
- `npm run deploy:devnet` (always rebuilds WITHOUT `short-deadline` first, then deploys)
- `npx tsx scripts/init-config.ts` (creates Config PDA on devnet; idempotent) · `npx tsx scripts/fund-demo.ts [addr…]` (balances + airdrop attempt). Scripts read `app/.env.local`; `SOLANA_RPC_URL` overrides the RPC.
- Treasury keypair: `~/.config/solana/verityx-treasury.json` (`8AR9jzUWJHmkuKLMscKAuZxpP4pMHfUquDkTvomtGvbe`)
- `cd app && npm run dev` (already passes `--experimental-https`; Pollar needs a secure context; `npm run dev:http` for plain http)
- Keypairs (outside repo): deployer `~/.config/solana/id.json`, relayer `~/.config/solana/verityx-relayer.json`, program `~/.config/solana/verityx_escrow-program-keypair.json` (symlinked to `target/deploy/verityx_escrow-keypair.json`)
- After every program change: rebuild, copy IDL + types into `app/lib/anchor/`, redeploy.

## Hard rules
- **Secrets:** never commit, print, or paste secret values. Secrets live in `.env.local` / `app/.env.local` and `.secrets/SECRETS.local.md` (all gitignored). Code reads env var names only. Before every commit run `git status` and make sure no `.env*` (except `.env.example`), `.secrets/`, `*-keypair.json` or `id.json` is staged.
- **Scope discipline:** build the golden path first (create link → pay → protected → scan QR → paid out; plus expiry refund). Anything else is in the cut list in `docs/06_PLAN.md`. Ask before adding features.
- **Do not fake on-chain behaviour.** Every money movement in the demo must be a real devnet transaction with an explorer link. If something is mocked, label it in the README "What's real" table.
- **Pollar first:** run the Pollar spike (`docs/04_POLLAR.md` §4) in the first working session and report results to the user before building the checkout UI on top of assumptions.
- Program security: every fund-moving instruction must constrain destination token accounts to the order's recorded seller/courier/treasury/buyer (see invariants in `docs/03_PROGRAM_SPEC.md`). The relayer must never be able to redirect funds.
- The relayer endpoint must validate transactions before co-signing (see `docs/05_APP_SPEC.md` §5).
- Keep the repo **private during the build**; the user flips it **public before submission**. Code must be open source (MIT license file).
- Prefer small, working commits with clear messages. Don't refactor working code close to the deadline.
- If a library API differs from what the docs say (versions move fast), check `node_modules/<pkg>/README.md`, its `.d.ts` types, or the package repo, then update the docs.

## Communication
The user writes in Egyptian Arabic; reply to them in Egyptian Arabic. All code, comments, commit messages and docs in English.
