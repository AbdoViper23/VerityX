// Debug helper: lists the latest orders from Supabase and where the buyer's money actually is on-chain.
// Usage: npx tsx scripts/inspect-orders.ts [limit]
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { makeConnection } from "./lib";

const MINT = new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const TOKEN = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");

async function main() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const limit = Number(process.argv[2] ?? 5);
  const res = await fetch(`${url}/rest/v1/orders?select=*&order=created_at.desc&limit=${limit}`, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
  });
  const orders = (await res.json()) as Array<Record<string, string>>;
  const conn = makeConnection();
  for (const o of orders) {
    const pda = new PublicKey(o.order_pda);
    const vault = getAssociatedTokenAddressSync(MINT, pda, true);
    const vaultInfo = await conn.getParsedAccountInfo(vault);
    const vaultAmt = vaultInfo.value ? (vaultInfo.value.data as { parsed: { info: { tokenAmount: { uiAmountString: string } } } }).parsed.info.tokenAmount.uiAmountString : "no vault";
    const pdaTokens = await conn.getParsedTokenAccountsByOwner(pda, { programId: TOKEN });
    const pdaLamports = await conn.getBalance(pda);
    const sigs = await conn.getSignaturesForAddress(pda, { limit: 10 });
    const buyerSigs = await conn.getSignaturesForAddress(new PublicKey(o.buyer_address), { limit: 5 });
    console.log(`\norder ${o.id}  status(mirror)=${o.status}  created=${o.created_at}`);
    console.log(`  buyer ${o.buyer_address}  total ${Number(o.total_base) / 1e6} USDC`);
    console.log(`  vault ${vault.toBase58()} = ${vaultAmt}`);
    console.log(`  token accounts owned by order PDA: ${pdaTokens.value.map((a) => `${a.pubkey.toBase58()}=${a.account.data.parsed.info.tokenAmount.uiAmountString}`).join(", ") || "none"}`);
    console.log(`  PDA lamports ${pdaLamports}`);
    console.log(`  PDA txs: ${sigs.map((s) => s.signature.slice(0, 10) + (s.err ? "(err)" : "")).join(" ")}`);
    console.log(`  buyer recent txs: ${buyerSigs.map((s) => `${s.signature}${s.err ? "(err)" : ""}`).join(" ")}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
