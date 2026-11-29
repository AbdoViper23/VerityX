# 00 — Hackathon facts

Legend: ✅ verified from a public source · ⚠️ reported by others / unverified — **check the Dev3pack dashboard** · ❓ unknown

## Event
- ✅ **Dev3pack Global Hackathon** — "the largest Solana university hackathon". Build days **27–29 November 2026**, hybrid (online or at a local build station). Site: https://hack.dev3pack.xyz · FAQ: https://hack.dev3pack.xyz/faq · Dashboard: https://app.dev3pack.xyz
- ✅ Build stations include **Cairo (Egypt)**, plus many LATAM cities (Buenos Aires, Santa Cruz/Bolivia, Lima, São Paulo, Tegucigalpa, …).
- ✅ Sponsors listed publicly include Solana, Solana Mobile, Firecrawl, ElevenLabs and **Supabase**.
- ✅ Top teams are invited to the **Bridge Accelerator** from 7 Dec.
- ⚠️ Submission deadline: Sunday 29 Nov. One listing (hacklist.io) says **23:59 Dubai time (= 21:59 Cairo, 19:59 UTC)**. The exact UTC cutoff is on the user's dashboard → stored in `.secrets/SECRETS.local.md` as `DEADLINE`. **Internal target: submit by 18:00 Cairo on Sunday.**

## Tracks we target
| Track | Prize | Why we fit | Priority |
|---|---|---|---|
| ✅/⚠️ **Best App Overall on Solana** | Public site says $10,000+; dashboard (per other teams) shows 2,500 / 1,500 / 1,000 USDC | Real users (social sellers + buyers), real problem (trust), real on-chain logic (escrow, atomic split, reputation) | **Must** |
| ⚠️ **Pollar — Payments** | $500 | Non-crypto buyer pays USDC via Google/email login; seller paid out to a Pollar wallet | **Must** |
| ⚠️ **Solana Mobile (Seeker)** | see dashboard | Native Android courier app from the official `expo-kit-wallet` template: MWA connect, camera QR scan, courier signs and sends `confirm_delivery`; APK on GitHub Releases | **Must** |
| ⚠️ Local track (selected countries, Egypt has a build station) | $500 | Check dashboard if Egypt local track exists and what it requires | Check |
| ⚠️ Best Agentic App | $250 | Not our focus | Skip |
| ⚠️ Best DeFi App | $250 | Weak fit | Skip |

## Submission requirements (collected)
- ⚠️ **Demo video < 3 minutes** — reportedly strict: longer videos are disqualified from prizes. It must show a **working product**, not slides.
- ⚠️ Optional **technical walkthrough video (≤ 5 min)** — do it if time allows.
- ⚠️ **Open source**, public GitHub repo (keep private while building; flip to public before deadline).
- ⚠️ **Unique Rust Solana program deployed to devnet** (other teams' checklists cite Anchor 1.2.x); list **program ID(s)** in README.
- ⚠️ **Live demo URL** (Vercel).
- ⚠️ "Bonus points" reported by one team: deep use of `@solana/kit`, Codama, Token-2022 `token_interface`, subscriptions/allowances, pay-kit (x402). We use `token_interface`; the rest is **out of scope** (time).
- ❓ Team size / multi-track limits → check dashboard "Tracks & Prizes" + "Project Submission" FAQ.

## How Solana hackathon judges usually score (reference)
Solana Foundation's own hackathon pages ask one question: **"could this be a real app that people will actually use?"** — real user and problem, a working end-to-end demo, a reason it belongs on Solana, quality of execution. Design every decision around those four.

## Our answers to the four questions
1. **Real user/problem:** social-commerce buyers fear prepaying strangers; sellers fear shipping first → cash-on-delivery dominates in Egypt and LATAM.
2. **Working demo:** link → Google-login pay → escrow → courier QR scan → atomic payout; plus automatic refund on expiry. All on devnet with explorer links.
3. **Why Solana:** sub-cent fees make a $10 order escrow viable; one atomic tx splits seller/courier/platform and updates reputation; programmable refunds with no trusted middleman; portable on-chain seller reputation.
4. **Execution:** polished mobile-first UI (buyers open links on phones), OG link previews in WhatsApp, clean README with a "What's real" table.
