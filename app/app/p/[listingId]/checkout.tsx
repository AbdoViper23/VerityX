"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "cn";
import { AlertCircle, ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { AccountChip, LoginGate, PollarShell, useSolanaAccount } from "@/components/pollar";
import { Button, buttonVariants } from "@/components/ui/button";
import { EASE } from "@/components/motion";
import { VaultSeal } from "@/components/vault-seal";
import { POLLAR_PAY_TO, deliveryStorageKey, fmtUsd, type OrderStatus, type OrderView } from "@/lib/verityx";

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
  { key: "creating", label: "Preparing your order…" },
  { key: "paying", label: "Sending your payment…" },
  { key: "confirming", label: "Holding your money safely…" },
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
                    <span className="text-[12px] font-normal text-paper/65">Held safely until you get your order</span>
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
      {!busy && <p className="text-center text-[13px] text-muted-foreground">Next: you&apos;ll get your delivery QR on the order page.</p>}
    </div>
  );
}

type MyOrder = { id: string; status: OrderStatus; total: string; createdAt: string };

const PAID_HEADLINE: Partial<Record<OrderStatus, { title: string; body: string }>> = {
  funded: {
    title: "You've already paid for this",
    body: "Your money is held safely. Open your order to see the delivery QR — show it when you receive the item.",
  },
  delivered: { title: "You received this order", body: "The seller has been paid. Thanks for buying with VerityX." },
  refunded: { title: "This order was refunded", body: "Your money is back in your account." },
  cancelled: { title: "The seller cancelled this order", body: "Your money is back in your account." },
};

/** Shows the buyer's existing order for this link (if any) instead of silently offering to pay again. */
function BuyerOrders({ listingId, buyer, totalBase }: { listingId: string; buyer: string; totalBase: number }) {
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  const [buyAgain, setBuyAgain] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/listings/${listingId}/my-orders?buyer=${buyer}`)
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d: { orders: MyOrder[] }) => alive && setOrders(d.orders))
      .catch(() => alive && setOrders([]));
    return () => {
      alive = false;
    };
  }, [listingId, buyer]);

  if (orders === null) return <div className="h-14 animate-pulse rounded-2xl bg-muted" />;

  const latest = orders.find((o) => o.status !== "created");
  const info = latest ? PAID_HEADLINE[latest.status] : undefined;
  if (!latest || !info || buyAgain) return <PayButton listingId={listingId} buyer={buyer} totalBase={totalBase} />;

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-ink/10">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
          <ShieldCheck className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-ink">{info.title}</p>
          <p className="text-sm text-pretty text-muted-foreground">{info.body}</p>
        </div>
      </div>
      <Link href={`/o/${latest.id}`} className={cn(buttonVariants({ size: "lg" }), "press h-13 rounded-2xl text-base font-semibold")}>
        Open my order <ArrowRight className="size-4" />
      </Link>
      <button type="button" className="self-center text-sm text-muted-foreground underline underline-offset-4" onClick={() => setBuyAgain(true)}>
        Buy this again
      </button>
    </div>
  );
}

export default function Checkout({ listingId, totalBase }: { listingId: string; totalBase: number }) {
  return (
    <PollarShell>
      <LoginGate title="Log in to pay" subtitle="Use Google or your email. It takes a few seconds.">
        {(address) => (
          <div className="flex flex-col gap-3">
            <AccountChip compact />
            <BuyerOrders listingId={listingId} buyer={address} totalBase={totalBase} />
          </div>
        )}
      </LoginGate>
    </PollarShell>
  );
}
