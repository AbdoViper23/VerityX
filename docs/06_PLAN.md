# 06 — Build plan (≈28 hours, Cairo time UTC+2)

Start: **Sat 28 Nov ~17:00**. Internal submit target: **Sun 29 Nov 18:00**. Hard deadline: see `DEADLINE` in `.secrets/SECRETS.local.md` (likely 21:59 Cairo).
Rule: **the golden path on devnet + the video beat every feature.** If a milestone slips by >1h, cut from the cut list, don't push the video later.

## Milestones
| # | Window (Cairo) | Goal | Done when |
|---|---|---|---|
| M0 | Sat 17:00–18:00 | Setup | Repo (private), Anchor workspace, Next.js app, Vercel project, Supabase project, `.env.local` filled, devnet wallets funded (relayer SOL, buyer USDC via faucet) |
| M1 | Sat 17:30–19:00 | **Pollar spike** (parallel with M0/M2) | `docs/04_POLLAR.md` §4 steps A–D answered in `PROGRESS.md`; decision taken |
| M2 | Sat 18:00–23:00 | Program | All instructions from `03_PROGRAM_SPEC.md` + tests green locally; deployed to devnet; `init-config` run; IDL copied to app |
| M3 | Sat 19:00–01:00 | App skeleton + API | `/sell`, `/p/[id]`, `/o/[id]`, `/courier` render; Supabase tables; `lib/solana.ts`; `/api/orders` creates real devnet orders |
| — | Sun 01:00–07:00 | Sleep (seriously — the video needs a working brain) | |
| M4 | Sun 07:00–11:00 | **End-to-end on Vercel** | Real flow works on phones: link → Pollar pay → Funded → QR scan → Delivered; refund path with 2-min deadline |
| M5 | Sun 11:00–14:00 | Polish | OG preview in WhatsApp, reputation badge, status timeline, copy, error states, mobile layout |
| M6 | Sun 14:00–16:30 | Video + README | Demo video < 3:00 recorded & uploaded; README with "What's real", program ID, architecture image, run instructions |
| M7 | Sun 16:30–18:00 | Submit | Repo public + MIT license; submission form (all tracks: Best App Overall + Pollar + any local track); links tested in incognito |
| buffer | Sun 18:00–deadline | Fix only critical bugs | |

## Team split
**4 people**
- **A — Program:** M2 (program, tests, deploy, scripts), then help with `/api/relay` validation.
- **B — Backend/Pollar:** M1 spike, Supabase, `lib/solana.ts`, all API routes, relayer.
- **C — Frontend:** pages, Pollar UI components, QR render/scan, OG metadata, mobile polish.
- **D — Product/demo:** demo data (seller listing with a good product photo), pitch narrative, README, video script & recording, submission form; tests the flow on real phones every few hours.

**2 people:** A+D (program + README/video), B+C (Pollar, API, frontend).
**Solo:** order = spike → program (happy path + refund only) → API → buyer pay page → courier page → refund → README → video. Skip `cancel_order` UI and seller dashboard (show orders via explorer instead).

## Cut list (cut in this order if late)
1. Seller dashboard `/sell/orders` → replace with a simple list on `/sell`
2. `cancel_order` UI (keep the instruction)
3. Supabase Storage uploads (use image URLs)
4. OG generated image (use the product image URL)
5. Courier payout address (courier fee → seller)
6. Technical walkthrough video
**Never cut:** devnet escrow + QR confirm + refund; Pollar login + pay; the < 3-min video; public repo.

## Daily checkpoints (send to the user)
- Sat 19:00 — spike results + go/no-go on Pollar transfers
- Sat 23:00 — program deployed (program ID)
- Sun 11:00 — first full flow on phones
- Sun 16:30 — video uploaded
