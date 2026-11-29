# 07 — Demo video, README, submission

## Demo video — **done: https://youtu.be/nOu1OcX57Vs (2:31)**
Final cut: story scenes (seller Emma, buyer Lily) + real screen recordings of the live app and its devnet transactions; English voice-over, captions. Original plan below.

### Original plan (target 2:45, hard max < 3:00)
Record the real product on devnet. Screen-record two phones (buyer + courier) or browser windows in mobile view, plus the seller view. Voice-over in English, subtitles optional.

| Time | Scene | Voice-over (keep it tight) |
|---|---|---|
| 0:00–0:15 | Hook: WhatsApp chat "Can I pay on delivery?" | "Millions of people sell on WhatsApp and Instagram. Buyers won't prepay strangers. Sellers won't ship first. So everything is cash on delivery." |
| 0:15–0:35 | Seller creates link on `/sell`, shares to WhatsApp; rich preview appears | "VerityX turns any chat into a protected checkout. The seller creates a link in seconds." |
| 0:35–1:10 | Buyer opens link → reputation badge → Google login (Pollar) → Pay → "Protected" + QR | "The buyer logs in with Google through Pollar — no wallet, no seed phrase — and pays in USDC. The money is locked in a Solana escrow, not sent to the seller." |
| 1:10–1:50 | Courier at the door: buyer inspects, shows QR, courier scans → success; explorer shows one tx with 3 transfers | "The buyer checks the item, then shows the QR. One atomic Solana transaction pays the seller, pays the courier, takes our fee and updates the seller's on-chain reputation." |
| 1:50–2:20 | Second order with 2-min deadline expires → "Get my money back" → refunded | "If it never arrives, the buyer gets a refund after the deadline. No support tickets, no middleman." |
| 2:20–2:45 | Architecture slide (1 image) + why Solana + roadmap (Pollar ramps for LATAM sellers, courier integrations) | "Sub-cent fees make escrow viable for a $10 order. Next: cash-out through Pollar's local ramps and courier integrations." |

Tips: pre-fund wallets, pre-create the expired order (start its 2-min timer before recording), pre-load pages, cut dead time in editing, show explorer links briefly.

## README.md outline (repo root)
1. Title + one-line pitch + demo video link + live URL
2. The problem (3 lines) and the solution (GIF or 3 screenshots)
3. **How it works** (5 numbered steps) + architecture diagram (mermaid from `02_ARCHITECTURE.md`)
4. **Why Solana** (fees, atomic settlement, programmable refunds, portable reputation)
5. **Pollar integration** (what we use: login, Solana wallet, USDC transfers; where in code)
6. **Program**: ID on devnet + explorer link, instructions table, security invariants
7. **What's real** table: | Feature | Status | e.g. "Escrow, payouts, refunds: real devnet transactions", "Fiat ramps: roadmap", "Courier company integration: roadmap" |
8. Trust model & known limitations (honest)
9. Run locally (prereqs, env vars from `.env.example`, commands)
10. Team, license (MIT)

## Submission checklist
- [x] Program deployed to devnet, ID in README, Config initialized
- [x] Live URL works on a phone (HTTPS) — https://verityx-protocol.vercel.app
- [x] Demo video < 3:00 (2:31), uploaded — https://youtu.be/nOu1OcX57Vs
- [x] Courier APK published — [GitHub release `courier-v0.1.0`](https://github.com/AbdoViper23/VerityX/releases/latest)
- [x] Repo **public**, MIT `LICENSE`
- [x] No secrets in history (scanned all commits: env/keypair files, JWTs, API keys, keypair arrays, DB URLs — clean)
- [x] `.env.example` complete; `/spike` hidden in production (404 unless `ENABLE_SPIKE=1`)
- [ ] (Optional) technical walkthrough ≤ 5:00
- [ ] Submission form: description, tracks selected (Best App Overall, Pollar Payments, Solana Mobile, local track if eligible), team members invited, all links
- [ ] Submitted before the deadline
