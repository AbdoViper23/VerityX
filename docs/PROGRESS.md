# PROGRESS (keep short; update after each milestone)

Last update: Sat 28 Nov ~17:45 Cairo

## Status
- [~] M0 Setup — repo, Anchor workspace, Next.js app, LICENSE, README stub done. Pending: GitHub private remote, Vercel, Supabase, `.env.local`, devnet SOL (airdrop rate-limited), buyer USDC
- [ ] M1 Pollar spike → results below
- [ ] M2 Program deployed — Program ID (reserved, not deployed): `GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e`
- [ ] M3 App skeleton + API
- [ ] M4 End-to-end on Vercel — URL: `TBD`
- [ ] M5 Polish
- [ ] M6 Video + README — Video: `TBD`
- [ ] M7 Submitted

## Pollar spike results
- A login/address:
- B token/mint shown:
- C programmatic transfer (API name, fee sponsored?):
- D off-curve recipient (owner vs ATA):
- E arbitrary signing:
- Decision:

## Decisions log
- Toolchain: Anchor 1.2.2 + Solana 4.1.2 (recommended pair). Tests run with `--validator legacy`.
- Public keys: deployer/admin `Bp9kQXWF651rXs1X1TkZYFCHEyxTB1qbPVH79zRHz3Qn`, relayer/authority `AM9pdNNE4d5wMSpa6BCXxH6Tpz4eUiooB72c4Mat3Fe9`.

## Known issues / limitations
- Devnet faucet rate-limits CLI airdrops → use https://faucet.solana.com.
