"use client";

// Pollar spike, steps A–E from docs/04_POLLAR.md §4.
// Every action logs its raw result so we can copy findings into docs/PROGRESS.md.
import "@pollar/react/styles.css";
import { PollarProvider, usePollar, useChains } from "@pollar/react";
import type { PollarClientConfig } from "@pollar/core";
import { useCallback, useMemo, useState } from "react";
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";

const API_KEY = process.env.NEXT_PUBLIC_POLLAR_API_KEY ?? "";
const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
const DEFAULT_MINT =
  process.env.NEXT_PUBLIC_USDC_MINT || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
// Any program id works for deriving an off-curve owner; use the VerityX program id if set.
const PDA_PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_VERITYX_PROGRAM_ID || "GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e",
);

// Module-scope config: the provider locks the client at first render.
const clientConfig: PollarClientConfig = { apiKey: API_KEY };

const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

type LogEntry = { t: string; step: string; data: unknown };

function errToJson(e: unknown) {
  if (e instanceof Error) {
    const extra = Object.fromEntries(
      Object.entries(e as unknown as Record<string, unknown>).filter(([k]) => k !== "stack"),
    );
    return { name: e.name, message: e.message, ...extra };
  }
  return e;
}

/** Summarise a confirmed tx: fee payer, signers, programs, token balance deltas by owner. */
async function analyzeTx(conn: Connection, sig: string) {
  for (let i = 0; i < 20; i++) {
    const tx = await conn.getParsedTransaction(sig, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (tx) {
      const keys = tx.transaction.message.accountKeys;
      const pre = tx.meta?.preTokenBalances ?? [];
      const post = tx.meta?.postTokenBalances ?? [];
      const tokenDeltas = post.map((p) => {
        const before = pre.find((b) => b.accountIndex === p.accountIndex);
        return {
          tokenAccount: keys[p.accountIndex].pubkey.toBase58(),
          owner: p.owner,
          mint: p.mint,
          before: before?.uiTokenAmount.uiAmountString ?? "0 (new account)",
          after: p.uiTokenAmount.uiAmountString,
        };
      });
      return {
        ok: tx.meta?.err == null,
        err: tx.meta?.err ?? null,
        feePayer: keys[0].pubkey.toBase58(),
        signers: keys.filter((k) => k.signer).map((k) => k.pubkey.toBase58()),
        feeLamports: tx.meta?.fee,
        programs: tx.transaction.message.instructions.map((ix) =>
          "parsed" in ix ? `${ix.program}:${(ix.parsed as { type?: string })?.type}` : ix.programId.toBase58(),
        ),
        tokenDeltas,
        explorer: explorerTx(sig),
      };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { ok: false, err: "tx not found after 30s", explorer: explorerTx(sig) };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border p-3">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Btn(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
    />
  );
}

function Spike() {
  const pollar = usePollar();
  const chains = useChains();
  const conn = useMemo(() => new Connection(RPC_URL, "confirmed"), []);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [dest, setDest] = useState("");
  const [amount, setAmount] = useState("10000"); // 0.01 USDC
  const [mint, setMint] = useState(DEFAULT_MINT);
  const [pdaSeed] = useState(() => crypto.randomUUID().replace(/-/g, "").slice(0, 16));

  const push = useCallback((step: string, data: unknown) => {
    setLog((l) => [{ t: new Date().toLocaleTimeString(), step, data }, ...l]);
    console.log(`[spike] ${step}`, data);
  }, []);

  const solWallet = pollar.wallets.find((w) => w.chain === "SOLANA");
  const solAddress = solWallet?.address ?? "";

  // D: an off-curve owner (PDA) and its ATA for the selected mint.
  const pda = useMemo(
    () =>
      PublicKey.findProgramAddressSync(
        [new TextEncoder().encode("spike"), new TextEncoder().encode(pdaSeed)],
        PDA_PROGRAM_ID,
      )[0],
    [pdaSeed],
  );
  const pdaAta = useMemo(() => {
    try {
      return getAssociatedTokenAddressSync(new PublicKey(mint), pda, true);
    } catch {
      return null;
    }
  }, [mint, pda]);

  const run = useCallback(
    async (step: string, fn: () => Promise<unknown>) => {
      setBusy(true);
      try {
        push(step, await fn());
      } catch (e) {
        push(`${step} THREW`, errToJson(e));
      } finally {
        setBusy(false);
      }
    },
    [push],
  );

  const send = (step: string, destination: string) =>
    run(step, async () => {
      const outcome = await pollar.sendPayment({
        chain: "SOLANA",
        destination,
        amount,
        mint: mint || null,
      });
      push(`${step} outcome`, outcome);
      const sig = "hash" in outcome ? outcome.hash : undefined;
      return sig ? analyzeTx(conn, sig) : { note: "no signature returned" };
    });

  const rpcBalances = () =>
    run("B rpc balances", async () => {
      const owner = new PublicKey(solAddress);
      const lamports = await conn.getBalance(owner);
      const tokens = await conn.getParsedTokenAccountsByOwner(owner, {
        programId: new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"),
      });
      const tokens22 = await conn.getParsedTokenAccountsByOwner(owner, {
        programId: new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"),
      });
      return {
        sol: lamports / 1e9,
        tokenAccounts: [...tokens.value, ...tokens22.value].map((a) => ({
          ata: a.pubkey.toBase58(),
          mint: a.account.data.parsed.info.mint,
          amount: a.account.data.parsed.info.tokenAmount.uiAmountString,
          program: a.account.owner.toBase58(),
        })),
      };
    });

  const checkPdaAta = () =>
    run("D ata exists?", async () => {
      if (!pdaAta) return "invalid mint";
      const info = await conn.getParsedAccountInfo(pdaAta);
      return { pda: pda.toBase58(), ata: pdaAta.toBase58(), exists: !!info.value, data: info.value?.data };
    });

  const tryArbitrarySign = () =>
    run("E signSolanaTransaction(memo)", async () => {
      const client = pollar.getClient();
      const payer = new PublicKey(solAddress);
      const { blockhash } = await conn.getLatestBlockhash();
      const tx = new Transaction({ feePayer: payer, recentBlockhash: blockhash }).add(
        new TransactionInstruction({
          programId: MEMO_PROGRAM_ID,
          keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
          data: new TextEncoder().encode("verityx spike") as Buffer,
        }),
      );
      const b64 = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
      const hasFn = typeof (client as unknown as { signSolanaTransaction?: unknown }).signSolanaTransaction;
      push("E fn type", hasFn);
      const signed = await client.signSolanaTransaction(b64);
      return { signedLength: signed.length, note: "signed (not broadcast)" };
    });

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-3 p-4 text-sm">
      <h1 className="text-xl font-semibold">Pollar spike</h1>
      <p className="text-muted-foreground">
        API key: {API_KEY ? "set" : "MISSING (NEXT_PUBLIC_POLLAR_API_KEY)"} · secure context:{" "}
        {String(typeof window !== "undefined" && window.isSecureContext)} · config: {pollar.configStatus} · RPC:{" "}
        {new URL(RPC_URL).host}
      </p>

      <Section title="A — Login & address">
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => pollar.openLoginModal()}>Open login modal</Btn>
          <Btn onClick={() => pollar.login({ provider: "google" })}>Google</Btn>
          {pollar.isAuthenticated && !solWallet && (
            <Btn disabled={busy} onClick={() => run("A createWallet", () => pollar.createWallet())}>
              Create wallet
            </Btn>
          )}
          {pollar.isAuthenticated && <Btn onClick={() => pollar.logout()}>Logout</Btn>}
          <Btn onClick={() => push("A app config", pollar.appConfig)}>Dump app config</Btn>
        </div>
        <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
          {JSON.stringify(
            {
              isAuthenticated: pollar.isAuthenticated,
              verified: pollar.verified,
              hasWallet: pollar.hasWallet,
              wallets: pollar.wallets,
              chains: chains.chains,
              primaryChain: chains.primaryChain,
              primaryAddress: chains.primaryAddress,
            },
            null,
            2,
          )}
        </pre>
        {solAddress && (
          <a className="underline" href={explorerAddr(solAddress)} target="_blank" rel="noreferrer">
            Solana address on explorer ↗
          </a>
        )}
      </Section>

      <Section title="B — Token visibility">
        <p>Fund the address with devnet SOL (faucet.solana.com) and USDC (faucet.circle.com → Solana Devnet), then compare.</p>
        <div className="flex flex-wrap gap-2">
          <Btn
            disabled={busy || !pollar.isAuthenticated}
            onClick={() =>
              run("B pollar balances", async () => {
                await pollar.refreshWalletBalance();
                return pollar.getClient().getWalletBalanceState();
              })
            }
          >
            Pollar balances
          </Btn>
          <Btn
            disabled={busy || !pollar.isAuthenticated}
            onClick={() =>
              run("B enabled assets", async () => {
                await pollar.refreshAssets();
                return pollar.getClient().getEnabledAssetsState();
              })
            }
          >
            Enabled assets
          </Btn>
          <Btn disabled={busy || !solAddress} onClick={rpcBalances}>
            RPC balances
          </Btn>
          <Btn onClick={() => pollar.openWalletBalanceModal()}>Balance modal</Btn>
          <Btn onClick={() => pollar.openEnabledAssetsModal()}>Assets modal</Btn>
        </div>
        <pre className="overflow-x-auto rounded bg-muted p-2 text-xs">
          {JSON.stringify(pollar.walletBalance, null, 2)}
        </pre>
      </Section>

      <Section title="C — Programmatic transfer (sendPayment)">
        <label className="flex flex-col gap-1">
          Mint (empty = native SOL)
          <input className="rounded border p-2 font-mono text-xs" value={mint} onChange={(e) => setMint(e.target.value.trim())} />
        </label>
        <label className="flex flex-col gap-1">
          Amount (base units; 10000 = 0.01 USDC)
          <input className="rounded border p-2 font-mono text-xs" value={amount} onChange={(e) => setAmount(e.target.value.trim())} />
        </label>
        <label className="flex flex-col gap-1">
          Destination (any devnet wallet address)
          <input className="rounded border p-2 font-mono text-xs" value={dest} onChange={(e) => setDest(e.target.value.trim())} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Btn disabled={busy || !solAddress || !dest} onClick={() => send("C sendPayment", dest)}>
            Send
          </Btn>
          <Btn onClick={() => pollar.openSendModal()}>Send modal (fallback)</Btn>
        </div>
      </Section>

      <Section title="D — Off-curve recipient (PDA owner vs ATA)">
        <p className="font-mono text-xs break-all">
          PDA owner: {pda.toBase58()}
          <br />
          ATA (owner off-curve): {pdaAta?.toBase58() ?? "invalid mint"}
        </p>
        <p>Run (a) first; if Pollar creates the ATA for the PDA, then (b) tests sending to an existing ATA.</p>
        <div className="flex flex-wrap gap-2">
          <Btn disabled={busy || !solAddress} onClick={() => send("D(a) send to PDA owner", pda.toBase58())}>
            (a) Send to PDA owner
          </Btn>
          <Btn disabled={busy || !solAddress || !pdaAta} onClick={() => send("D(b) send to ATA", pdaAta!.toBase58())}>
            (b) Send to ATA address
          </Btn>
          <Btn disabled={busy} onClick={checkPdaAta}>
            Does ATA exist?
          </Btn>
        </div>
      </Section>

      <Section title="E — Arbitrary signing (bonus)">
        <p>Calls client.signSolanaTransaction(base64 memo tx). Expected to work only for external (SIWS) wallets.</p>
        <Btn disabled={busy || !solAddress} onClick={tryArbitrarySign}>
          Try sign memo tx
        </Btn>
      </Section>

      <Section title="Log (newest first; also in console)">
        <pre className="max-h-[60vh] overflow-auto rounded bg-muted p-2 text-xs">
          {log.map((e) => `${e.t}  ${e.step}\n${JSON.stringify(e.data, null, 2)}`).join("\n\n")}
        </pre>
      </Section>
    </main>
  );
}

export default function SpikeApp() {
  return (
    <PollarProvider client={clientConfig}>
      <Spike />
    </PollarProvider>
  );
}
