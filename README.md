# VerityX — escrow checkout for WhatsApp & Instagram sellers on Solana

> Pay strangers online like it's cash on delivery.

**Status:** work in progress — built for the Dev3pack Global Hackathon (Solana), 27–29 Nov 2026.

- Demo video: _TBD_
- Live demo: _TBD_
- Program ID (devnet): [`GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e`](https://explorer.solana.com/address/GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e?cluster=devnet)

## What it does
A seller sends a payment link in a chat. The buyer pays USDC after logging in with Google/email (via [Pollar](https://pollar.xyz)), with no crypto knowledge needed. The money sits in an on-chain escrow. At the door the courier scans a delivery QR from the buyer's phone, and one atomic transaction pays the seller, the courier and the platform fee and bumps the seller's on-chain reputation. If nothing is delivered before the deadline, the buyer gets a refund.

## How it works
_TBD — see `docs/02_ARCHITECTURE.md`._

## What's real
| Feature | Status |
|---|---|
| _TBD_ | |

## Repo layout
```
programs/verityx_escrow/   Anchor program (Rust)
tests/                   Anchor tests (TypeScript)
app/                     Next.js app (pages, API routes, lib)
scripts/                 init-config, demo funding
docs/                    design docs
```

## Run locally
Prereqs: Rust, Solana CLI 4.1.x, Anchor 1.2.x (via `avm`), Node 22.

```sh
anchor build && anchor test
cd app && cp .env.example .env.local   # fill in values
npm install && npm run dev             # https://localhost:3000
```

## License
MIT — see [LICENSE](LICENSE).
