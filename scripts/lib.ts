// Shared helpers for devnet scripts. Reads env from app/.env.local if present (never prints values).
import * as anchor from "@anchor-lang/core";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { existsSync, readFileSync } from "fs";
import { homedir } from "os";
import { join, resolve } from "path";
import { Agent as UndiciAgent, fetch as undiciFetch } from "undici";
import idl from "../target/idl/verityx_escrow.json";
import type { VerityxEscrow } from "../target/types/verityx_escrow";

const envFile = resolve(__dirname, "../app/.env.local");
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const expandHome = (p: string) => (p.startsWith("~/") ? join(homedir(), p.slice(2)) : p);

export function loadKeypair(path: string): Keypair {
  const raw = JSON.parse(readFileSync(expandHome(path), "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

export const env = (name: string, fallback?: string): string => {
  const v = process.env[name] || fallback;
  if (!v) throw new Error(`Missing env var ${name} (set it in app/.env.local)`);
  return v;
};

export const RPC_URL = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";

/** The public devnet RPC times out / drops connections now and then: retry network-level failures. */
// Reuse TLS connections: on slow networks each new handshake can take seconds.
export const rpcDispatcher = new UndiciAgent({ keepAliveTimeout: 60_000, keepAliveMaxTimeout: 600_000, connect: { timeout: 30_000 } });
const fetchWithRetry: typeof fetch = async (input, init) => {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return (await undiciFetch(input as string, {
        ...(init as object),
        dispatcher: rpcDispatcher,
      } as Parameters<typeof undiciFetch>[1])) as unknown as Response;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastErr;
};

export const makeConnection = () => new Connection(RPC_URL, { commitment: "confirmed", fetch: fetchWithRetry });
export const DEPLOYER_PATH = process.env.DEPLOYER_KEYPAIR_PATH || "~/.config/solana/id.json";
export const RELAYER_PATH = process.env.RELAYER_KEYPAIR_PATH || "~/.config/solana/verityx-relayer.json";
export const TREASURY_PATH = process.env.TREASURY_KEYPAIR_PATH || "~/.config/solana/verityx-treasury.json";

export function getProgram(payer: Keypair) {
  const connection = makeConnection();
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(payer), {
    commitment: "confirmed",
  });
  return new anchor.Program<VerityxEscrow>(idl as VerityxEscrow, provider);
}

export const configPda = (programId: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("config")], programId)[0];

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
