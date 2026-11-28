// Creates the Config PDA on devnet. Idempotent: prints the existing config if already initialized.
// Admin = deployer keypair, authority = relayer pubkey, treasury = TREASURY_PUBKEY or treasury keypair.
// Usage: npx tsx scripts/init-config.ts
import { PublicKey } from "@solana/web3.js";
import {
  DEPLOYER_PATH,
  RELAYER_PATH,
  TREASURY_PATH,
  configPda,
  env,
  explorerAddr,
  explorerTx,
  getProgram,
  loadKeypair,
} from "./lib";

async function main() {
  const admin = loadKeypair(DEPLOYER_PATH);
  const authority = loadKeypair(RELAYER_PATH).publicKey;
  const treasury = process.env.TREASURY_PUBKEY
    ? new PublicKey(process.env.TREASURY_PUBKEY)
    : loadKeypair(TREASURY_PATH).publicKey;
  const mint = new PublicKey(env("NEXT_PUBLIC_USDC_MINT", "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"));
  const feeBps = Number(env("VERITYX_FEE_BPS", "150"));

  const program = getProgram(admin);
  const config = configPda(program.programId);
  console.log("program  ", program.programId.toBase58());
  console.log("config   ", config.toBase58());

  const existing = await program.account.config.fetchNullable(config);
  if (existing) {
    console.log("Config already initialized:");
    console.log({
      admin: existing.admin.toBase58(),
      authority: existing.authority.toBase58(),
      treasury: existing.treasury.toBase58(),
      mint: existing.mint.toBase58(),
      feeBps: existing.feeBps,
    });
    if (!existing.authority.equals(authority)) console.warn("WARNING: authority differs from relayer keypair");
    if (!existing.mint.equals(mint)) console.warn("WARNING: mint differs from NEXT_PUBLIC_USDC_MINT (mint is not updatable)");
    return;
  }

  const sig = await program.methods
    .initializeConfig(feeBps)
    .accountsPartial({ admin: admin.publicKey, config, authority, treasury, mint })
    .rpc();
  console.log("initialized:", { admin: admin.publicKey.toBase58(), authority: authority.toBase58(), treasury: treasury.toBase58(), mint: mint.toBase58(), feeBps });
  console.log(explorerTx(sig));
  console.log(explorerAddr(config.toBase58()));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
