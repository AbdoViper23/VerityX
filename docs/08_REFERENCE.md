# 08 — Reference (versions, addresses, links, snippets)

Versions move fast — confirm with `anchor --version`, `solana --version`, `npm view <pkg> version`, and update this file.

## Toolchain (as researched, Nov 2026)
- **Anchor 1.x** is the stable line (1.0 was the first stable major; 1.1.x/1.2.x patches since). Other teams in this hackathon use **1.2.x**. Anchor v2 is a release candidate → **do not use v2**.
- Install: `cargo install avm --git https://github.com/solana-foundation/anchor --locked` (the project moved from coral-xyz → solana-foundation → stewarded by OtterSec; if a URL fails, use the docs install page) then `avm install latest && avm use latest`.
- Solana/Agave CLI: use the version recommended by the Anchor release notes (3.1.x was recommended for Anchor 1.1.x): `sh -c "$(curl -sSfL https://release.anza.xyz/v3.1.10/install)"` (adjust to the notes for your Anchor version).
- TS client package renamed: **`@anchor-lang/core`** (was `@coral-xyz/anchor`). Match its version to the Anchor CLI.
- Docs: https://www.anchor-lang.com/docs (release notes under Updates → Release Notes).

## Addresses / endpoints
- Devnet RPC: `https://api.devnet.solana.com` (rate-limited; prefer a Helius devnet URL in `SOLANA_RPC_URL`).
- Circle devnet USDC mint: `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` (6 decimals). Faucet: https://faucet.circle.com (choose Solana Devnet). **Confirm it matches the mint Pollar shows (spike step B).**
- Explorer: `https://explorer.solana.com/tx/<sig>?cluster=devnet` and `/address/<addr>?cluster=devnet`
- SOL airdrop: `solana airdrop 2 <addr> --url devnet` or https://faucet.solana.com

## Links
- Hackathon: https://hack.dev3pack.xyz · dashboard https://app.dev3pack.xyz · FAQ https://hack.dev3pack.xyz/faq
- Pollar: https://github.com/pollar-xyz/pollar · https://docs.pollar.xyz · npm `@pollar/core`, `@pollar/react`
- Pollar-on-Solana example: https://github.com/akolobulus/solawise
- Supabase JS: `@supabase/supabase-js`; Next.js OG: `next/og` (`ImageResponse`)
- QR: `qrcode.react` (render), `@zxing/browser` or `html5-qrcode` (scan; needs HTTPS for camera)

## Snippets (adapt to the installed versions)

### PDA-signed `transfer_checked` (Anchor, token_interface)
```rust
let order_id = ctx.accounts.order.order_id;
let bump = [ctx.accounts.order.bump];
let seeds: &[&[u8]] = &[b"order", &order_id, &bump];
let signer = &[seeds];
token_interface::transfer_checked(
    CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        TransferChecked {
            from: ctx.accounts.vault.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.seller_token.to_account_info(),
            authority: ctx.accounts.order.to_account_info(),
        },
        signer,
    ),
    amount,
    ctx.accounts.mint.decimals,
)?;
```

### Vault account constraint
```rust
#[account(
    init, payer = authority,
    associated_token::mint = mint,
    associated_token::authority = order,
    associated_token::token_program = token_program,
)]
pub vault: InterfaceAccount<'info, TokenAccount>,
```

### Courier partial-sign + relay (client)
```ts
const { tx: b64 } = await fetch(`/api/orders/${orderId}/confirm-tx`, { method: "POST", body: JSON.stringify({ deliveryPubkey }) }).then(r => r.json());
const tx = Transaction.from(Buffer.from(b64, "base64"));
tx.partialSign(deliveryKeypair);                      // relayer (fee payer) signs server-side after validation
const serialized = tx.serialize({ requireAllSignatures: false }).toString("base64");
await fetch("/api/relay", { method: "POST", body: JSON.stringify({ orderId, tx: serialized }) });
```

### Derivations (client/server)
```ts
const [config] = PublicKey.findProgramAddressSync([Buffer.from("config")], PROGRAM_ID);
const [order]  = PublicKey.findProgramAddressSync([Buffer.from("order"), uuidToBytes(orderId)], PROGRAM_ID);
const [seller] = PublicKey.findProgramAddressSync([Buffer.from("seller"), sellerPk.toBuffer()], PROGRAM_ID);
const vault = getAssociatedTokenAddressSync(mint, order, true /* allowOwnerOffCurve */);
```
