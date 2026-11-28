// Prints demo wallet balances, tries a devnet SOL airdrop for low wallets, and prints faucet links.
// Usage: npx tsx scripts/fund-demo.ts [extraAddress ...]
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, getAccount } from "@solana/spl-token";
import { DEPLOYER_PATH, RELAYER_PATH, RPC_URL, TREASURY_PATH, loadKeypair } from "./lib";

const MINT = new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");

async function usdc(conn: Connection, owner: PublicKey) {
  try {
    const a = await getAccount(conn, getAssociatedTokenAddressSync(MINT, owner, true));
    return Number(a.amount) / 1e6;
  } catch {
    return 0;
  }
}

async function main() {
  const conn = new Connection(RPC_URL, "confirmed");
  const wallets: [string, PublicKey][] = [
    ["deployer", loadKeypair(DEPLOYER_PATH).publicKey],
    ["relayer", loadKeypair(RELAYER_PATH).publicKey],
    ["treasury", loadKeypair(TREASURY_PATH).publicKey],
    ...process.argv.slice(2).map((a, i) => [`extra${i + 1}`, new PublicKey(a)] as [string, PublicKey]),
  ];
  for (const [name, pk] of wallets) {
    let sol = (await conn.getBalance(pk)) / LAMPORTS_PER_SOL;
    if (sol < 1 && (name === "deployer" || name === "relayer")) {
      try {
        const sig = await conn.requestAirdrop(pk, LAMPORTS_PER_SOL);
        await conn.confirmTransaction(sig, "confirmed");
        sol = (await conn.getBalance(pk)) / LAMPORTS_PER_SOL;
      } catch {
        console.log(`  (airdrop for ${name} rate-limited)`);
      }
    }
    console.log(`${name.padEnd(9)} ${pk.toBase58()}  SOL ${sol.toFixed(3)}  USDC ${await usdc(conn, pk)}`);
  }
  console.log("\nSOL faucet:  https://faucet.solana.com (devnet)");
  console.log("USDC faucet: https://faucet.circle.com (Solana Devnet) — mint", MINT.toBase58());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
