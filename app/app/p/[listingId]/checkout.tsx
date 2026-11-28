"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { AccountChip, LoginGate, PollarShell, useSolanaAccount } from "@/components/pollar";
import { Button } from "@/components/ui/button";
import { POLLAR_PAY_TO, deliveryStorageKey, fmtUsd, type OrderView } from "@/lib/verityx";

type Created = { orderId: string; orderPda: string; vaultAta: string; total: string; mint: string };
type Phase = "idle" | "creating" | "paying" | "confirming";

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

  const label = {
    idle: `Pay ${fmtUsd(totalBase)} — protected until delivery`,
    creating: "Preparing your protected order…",
    paying: "Sending payment…",
    confirming: "Locking your money in escrow…",
  }[phase];

  return (
    <div className="flex flex-col gap-2.5">
      <Button
        size="lg"
        className="h-auto min-h-14 rounded-xl px-4 py-3 text-base leading-snug whitespace-normal shadow-md shadow-brand/20"
        disabled={phase !== "idle"}
        onClick={pay}
      >
        {phase !== "idle" ? <Loader2 className="size-5 animate-spin" /> : <ShieldCheck className="size-5" />}
        {label}
      </Button>
      {phase !== "idle" && (
        <p className="text-center text-xs text-muted-foreground animate-in fade-in-0">Keep this page open — this takes a few seconds.</p>
      )}
      {error && (
        <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <Lock className="size-3.5" /> Held in escrow until delivery · refund if it doesn&apos;t arrive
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
