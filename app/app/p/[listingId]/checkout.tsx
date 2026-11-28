"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, ArrowRight, Check, Loader2, Lock, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { AccountChip, LoginGate, PollarShell, useSolanaAccount } from "@/components/pollar";
import { Button } from "@/components/ui/button";
import { EASE } from "@/components/motion";
import { VaultSeal } from "@/components/vault-seal";
import { POLLAR_PAY_TO, deliveryStorageKey, fmtUsd, type OrderView } from "@/lib/verityx";

type Created = { orderId: string; orderPda: string; vaultAta: string; total: string; mint: string };
export type Phase = "idle" | "creating" | "paying" | "confirming";

const pendingKey = (listingId: string, buyer: string) => `verityx:pending:${listingId}:${buyer}`;

async function poll(orderId: string, timeoutMs = 120_000): Promise<OrderView | null> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const res = await fetch(`/api/orders/${orderId}/sync`, { method: "POST" });
    if (res.ok) {
      const { order } = (await res.json()) as { order: OrderView | null };
      if (order && order.status !== "created") return order;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

function PayButton({ listingId, buyer, totalBase }: { listingId: string; buyer: string; totalBase: number }) {
  const router = useRouter();
  const { pollar } = useSolanaAccount();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);

  async function getOrCreateOrder(): Promise<Created> {
    // Reuse an unpaid order from a previous attempt so a failed payment can be retried.
    const saved = sessionStorage.getItem(pendingKey(listingId, buyer));
    if (saved) {
      const c = JSON.parse(saved) as Created;
      const r = await fetch(`/api/orders/${c.orderId}`);
      if (r.ok && (await r.json()).order?.status === "created" && localStorage.getItem(deliveryStorageKey(c.orderId))) return c;
      sessionStorage.removeItem(pendingKey(listingId, buyer));
    }
    const kp = Keypair.generate();
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ listingId, buyerAddress: buyer, deliveryPubkey: kp.publicKey.toBase58() }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "could not create order");
    // Store the delivery secret before paying so it's never lost.
    localStorage.setItem(deliveryStorageKey(data.orderId), bs58.encode(kp.secretKey));
    sessionStorage.setItem(pendingKey(listingId, buyer), JSON.stringify(data));
    return data as Created;
  }

  async function pay() {
    setError(null);
    try {
      setPhase("creating");
      const order = await getOrCreateOrder();

      setPhase("paying");
      const outcome = await pollar.sendPayment({
        chain: "SOLANA",
        destination: POLLAR_PAY_TO === "ata" ? order.vaultAta : order.orderPda,
        amount: order.total,
        mint: order.mint,
      });
      if (outcome.status === "error") {
        const o = outcome as { details?: string; message?: string };
        throw new Error(o.details || o.message || "payment failed");
      }

      setPhase("confirming");
      const funded = await poll(order.orderId);
      sessionStorage.removeItem(pendingKey(listingId, buyer));
      if (!funded) throw new Error("Payment sent but not confirmed yet — open your order page in a minute.");
      router.push(`/o/${order.orderId}`);
    } catch (e) {
      setError((e as Error).message);
      setPhase("idle");
    }
  }

  return <PayCta phase={phase} error={error} totalBase={totalBase} onPay={pay} />;
}

const PHASES: { key: Exclude<Phase, "idle">; label: string }[] = [
  { key: "creating", label: "Preparing your protected order…" },
  { key: "paying", label: "Sending payment…" },
  { key: "confirming", label: "Locking your money in escrow…" },
];

/** Presentational pay button + progress (exported for UI previews). */
export function PayCta({
  phase,
  error,
  totalBase,
  onPay,
}: {
  phase: Phase;
  error: string | null;
  totalBase: number;
  onPay: () => void;
}) {
  const busy = phase !== "idle";
  const idx = PHASES.findIndex((p) => p.key === phase);
  return (
    <div className="flex flex-col gap-3">
      <motion.div layout transition={{ duration: 0.45, ease: EASE }} className="overflow-hidden rounded-[1.5rem]">
        <AnimatePresence mode="popLayout" initial={false}>
          {!busy ? (
            <motion.div key="idle" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <Button
                size="lg"
                className="press group/pay relative h-auto min-h-16 w-full justify-between gap-3 overflow-hidden rounded-[1.5rem] px-5 py-3.5 text-left text-base leading-snug whitespace-normal"
                onClick={onPay}
              >
                <span aria-hidden className="animate-shimmer pointer-events-none absolute inset-0 opacity-40" />
                <span className="relative flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
                    <ShieldCheck className="size-5" />
                  </span>
                  <span className="flex flex-col">
                    <span className="font-semibold">Pay {fmtUsd(totalBase)}</span>
                    <span className="text-[12px] font-normal text-paper/65">Protected until delivery</span>
                  </span>
                </span>
                <ArrowRight className="relative size-5 transition-transform group-hover/pay:translate-x-1" />
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="busy"
              className="surface-ink flex items-center gap-4 rounded-[1.5rem] p-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <VaultSeal state={phase === "confirming" ? "locked" : "open"} className="w-20 shrink-0 text-paper/70" />
              <div className="flex min-w-0 flex-1 flex-col gap-2" aria-live="polite">
                {PHASES.map((p, i) => (
                  <span
                    key={p.key}
                    className={`flex items-center gap-2 text-[13px] transition-colors duration-300 ${i < idx ? "text-paper/55" : i === idx ? "font-semibold text-paper" : "text-paper/30"}`}
                  >
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      {i < idx ? (
                        <Check className="size-3.5 text-lime" strokeWidth={3} />
                      ) : i === idx ? (
                        <Loader2 className="size-3.5 animate-spin text-lime" />
                      ) : (
                        <span className="size-1.5 rounded-full bg-current" />
                      )}
                    </span>
                    {p.label}
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      {busy && (
        <p className="animate-in fade-in-0 text-center text-xs text-muted-foreground">Keep this page open — this takes a few seconds.</p>
      )}
      <AnimatePresence>
        {error && (
          <motion.p
            className="flex gap-2 rounded-2xl border border-seal/25 bg-seal/[0.06] p-3.5 text-sm text-ink"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: [0, -6, 5, -3, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-seal" />
            <span className="min-w-0 break-words">{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
      <p className="flex items-center justify-center gap-1.5 text-center font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground uppercase">
        <Lock className="size-3.5" /> Held in escrow until delivery · refund if late
      </p>
    </div>
  );
}

export default function Checkout({ listingId, totalBase }: { listingId: string; totalBase: number }) {
  return (
    <PollarShell>
      <LoginGate title="Log in to pay" subtitle="Use Google or your email — no crypto wallet needed.">
        {(address) => (
          <div className="flex flex-col gap-3">
            <AccountChip />
            <PayButton listingId={listingId} buyer={address} totalBase={totalBase} />
          </div>
        )}
      </LoginGate>
    </PollarShell>
  );
}
