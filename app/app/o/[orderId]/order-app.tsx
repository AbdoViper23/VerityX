"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Download,
  FilePlus2,
  Landmark,
  Loader2,
  Lock,
  PackageCheck,
  RotateCcw,
  SearchX,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { fmtDuration, useCountdown } from "@/components/status";
import { CountUp, EASE } from "@/components/motion";
import { VaultSeal, type SealState } from "@/components/vault-seal";
import { Button } from "@/components/ui/button";
import { deliveryStorageKey, encodeQr, explorerAddr, explorerTx, type ListingView, type OrderStatus, type OrderView } from "@/lib/verityx";

type Data = {
  order: OrderView;
  listing: ListingView | null;
  sigs: { create: string | null; fund: string | null; settle: string | null };
};

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "created", label: "Order created" },
  { key: "funded", label: "Paid, money held" },
  { key: "delivered", label: "Delivered" },
];

function Timeline({ status }: { status: OrderStatus }) {
  const reached = (k: OrderStatus) =>
    k === "created" || (k === "funded" && status !== "created") || (k === "delivered" && status === "delivered");
  const steps =
    status === "refunded" || status === "cancelled"
      ? [
          ...STEPS.slice(0, 2),
          {
            key: status,
            label: status === "refunded" ? "Refunded" : "Cancelled & refunded",
          },
        ]
      : STEPS;
  const currentIdx = steps.findIndex((s, i) => {
    const on = reached(s.key) || s.key === status;
    const nextOn = i < steps.length - 1 && (reached(steps[i + 1].key) || steps[i + 1].key === status);
    return on && !nextOn;
  });
  return (
    <ol className="grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => {
        const on = reached(s.key) || s.key === status;
        const last = i === steps.length - 1;
        const nextOn = !last && (reached(steps[i + 1].key) || steps[i + 1].key === status);
        const bad = on && (s.key === "refunded" || s.key === "cancelled");
        const current = i === currentIdx && !bad && s.key !== "delivered";
        return (
          <li key={s.key} className="relative flex flex-col items-center gap-2 text-center">
            {!last && (
              <span
                aria-hidden
                className="absolute top-[13px] left-[calc(50%+16px)] h-0.5 w-[calc(100%-32px)] overflow-hidden rounded-full bg-ink/10"
              >
                <motion.span
                  className="absolute inset-0 origin-left bg-ink"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: nextOn ? 1 : 0 }}
                  transition={{
                    duration: 0.8,
                    ease: EASE,
                    delay: 0.2 + i * 0.25,
                  }}
                />
              </span>
            )}
            <motion.span
              className={cn(
                "relative z-10 flex size-7 items-center justify-center rounded-full",
                bad ? "bg-seal text-white" : on ? "bg-ink text-lime" : "border-2 border-dashed border-ink/20 bg-card"
              )}
              initial={on ? { scale: 0.4, opacity: 0 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                type: "spring",
                stiffness: 500,
                damping: 18,
                delay: 0.1 + i * 0.25,
              }}
            >
              {current && <span aria-hidden className="animate-pulse-ring absolute inset-0 rounded-full text-ink" />}
              {on && (bad ? <RotateCcw className="size-3.5" strokeWidth={3} /> : <Check className="size-3.5" strokeWidth={3} />)}
            </motion.span>
            <span className={cn("text-[12.5px] leading-tight", on ? "font-semibold text-ink" : "text-muted-foreground")}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function DeliveryQr({ orderId }: { orderId: string }) {
  // Client-only component (ssr: false), so localStorage is available at first render.
  const [secret] = useState<string | null>(() => {
    try {
      return localStorage.getItem(deliveryStorageKey(orderId));
    } catch {
      return null;
    }
  });
  const wrap = useRef<HTMLDivElement>(null);

  if (!secret) {
    return (
      <p className="flex gap-2.5 rounded-2xl border border-seal/25 bg-seal/[0.06] p-3.5 text-sm text-ink">
        <Smartphone className="mt-0.5 size-4 shrink-0 text-seal" />
        Your delivery QR is saved on the phone you paid with. Open this page on that phone.
      </p>
    );
  }
  const url = encodeQr({ v: 1, o: orderId, k: secret }, window.location.origin);
  const download = () => {
    const canvas = wrap.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `verityx-delivery-${orderId.slice(0, 8)}.png`;
    a.click();
  };
  return (
    <div className="flex flex-col items-center gap-5">
      <p className="flex w-full items-center gap-2.5 rounded-2xl bg-seal/[0.08] p-3.5 text-sm font-semibold text-ink ring-1 ring-seal/25">
        <AlertTriangle className="size-5 shrink-0 text-seal" />
        <span>Check your item first. Showing this QR pays the seller.</span>
      </p>
      <div className="relative p-4">
        {/* Animated viewfinder corners */}
        {[
          "top-0 left-0 border-t-[3px] border-l-[3px] rounded-tl-2xl",
          "top-0 right-0 border-t-[3px] border-r-[3px] rounded-tr-2xl",
          "bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-2xl",
          "right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-2xl",
        ].map((c, i) => (
          <motion.span
            key={c}
            aria-hidden
            className={cn("absolute size-9 border-ink", c)}
            initial={{ opacity: 0, scale: 1.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 18,
              delay: 0.35 + i * 0.05,
            }}
          />
        ))}
        <motion.div
          ref={wrap}
          className="rounded-2xl bg-white p-3 shadow-[0_20px_40px_-20px_color-mix(in_oklch,var(--ink)_45%,transparent)] ring-1 ring-black/5"
          initial={{
            clipPath: "inset(50% 50% 50% 50% round 16px)",
            opacity: 0,
          }}
          animate={{ clipPath: "inset(0% 0% 0% 0% round 16px)", opacity: 1 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
        >
          <QRCodeCanvas
            value={url}
            size={240}
            marginSize={2}
            level="M"
            style={{
              display: "block",
              width: "min(240px, 62vw)",
              height: "auto",
            }}
          />
        </motion.div>
      </div>
      <p className="max-w-[18rem] text-center text-[13px] text-muted-foreground">
        Show it to whoever delivers your order. Turn up your screen brightness if it won&apos;t scan.
      </p>
      <Button variant="outline" className="press h-11 rounded-full px-5 font-semibold" onClick={download}>
        <Download className="size-4" /> Download QR
      </Button>
    </div>
  );
}

const SEAL: Record<OrderStatus, SealState> = {
  created: "open",
  funded: "locked",
  delivered: "released",
  refunded: "returned",
  cancelled: "returned",
};

const HEADLINE: Record<OrderStatus, string> = {
  created: "Waiting for your payment",
  funded: "Your money is held safely",
  delivered: "Delivered. All done!",
  refunded: "Your money is back",
  cancelled: "Cancelled. You're refunded.",
};

const SUB: Record<OrderStatus, string> = {
  created: "This takes a few seconds after you pay. Keep this page open.",
  funded: "The seller gets paid only after you receive your order. When it arrives: check the item, then show the QR below.",
  delivered: "You received your order and the seller has been paid.",
  refunded: "The full amount went back to your account.",
  cancelled: "The seller cancelled this order. The full amount went back to your account.",
};

function ReceiptLink({ href, icon: Icon, label }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <a
      className="group flex min-h-12 items-center gap-3 border-b border-dashed border-ink/15 py-2 text-sm last:border-b-0"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-paper text-ink ring-1 ring-ink/10 transition-colors group-hover:bg-lime">
        <Icon className="size-4" />
      </span>
      <span className="flex-1 font-medium text-ink">{label}</span>
      <ArrowUpRight className="size-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </a>
  );
}

export default function OrderApp({ orderId }: { orderId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [refundSig, setRefundSig] = useState<string | null>(null);

  const load = useCallback(async () => {
    // sync also promotes Created → Funded once the payment lands
    const s = await fetch(`/api/orders/${orderId}/sync`, {
      method: "POST",
    }).catch(() => null);
    if (s && s.status === 404) return setNotFound(true);
    const res = await fetch(`/api/orders/${orderId}`);
    if (res.ok) setData(await res.json());
  }, [orderId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 4000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  const left = useCountdown(data?.order.deadline);

  async function refund() {
    setRefunding(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/refund`, {
        method: "POST",
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setRefundSig(d.signature);
      toast.success("Refunded — your money is back");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRefunding(false);
    }
  }

  if (notFound) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-card text-muted-foreground ring-1 ring-ink/10">
          <SearchX className="size-6" />
        </span>
        <p className="font-display text-4xl text-ink">Order not found.</p>
        <p className="text-sm text-muted-foreground">Check the link you were sent, or open it on the device you paid with.</p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-6">
        <div className="surface-ink flex h-80 items-center justify-center rounded-[1.75rem]">
          <VaultSeal state="open" className="w-36 text-paper/50" />
        </div>
        <div className="skeleton h-28 rounded-[1.75rem]" />
        <div className="skeleton h-64 rounded-[1.75rem]" />
      </main>
    );
  }

  const { order, listing, sigs } = data;
  const open = order.status === "created" || order.status === "funded";
  const expired = left !== undefined && left <= 0;
  const settleSig = sigs.settle ?? refundSig;
  const s = order.status;
  const late = s === "funded" && expired;
  const deadlineText = new Date(order.deadline * 1000).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const heroTone =
    s === "funded" ? "surface-ink text-paper" : s === "delivered" ? "bg-lime text-ink" : "bg-card text-ink ring-1 ring-ink/[0.08]";
  const sealTone = s === "funded" ? "text-paper/60" : s === "delivered" ? "text-ink/50" : "text-ink/35";
  const dim = s === "funded" ? "text-paper/70" : "text-ink/65";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-6 pb-12">
      <motion.section
        layout
        className={cn("relative isolate overflow-hidden rounded-[1.75rem] p-5 shadow-xl shadow-ink/10", heroTone)}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
      >
        <p className={cn("truncate text-center text-sm font-medium", dim)}>{listing?.title ?? "Your order"}</p>

        <div className="mx-auto my-3 w-32">
          <VaultSeal key={s} state={SEAL[s]} className={sealTone} inverse={s === "delivered"} />
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <motion.h1
            key={late ? "late" : s}
            className="font-display text-[2.3rem] leading-[0.95] text-balance"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}
          >
            {late ? "Not delivered in time" : HEADLINE[s]}
          </motion.h1>
          <p className={cn("max-w-[20rem] text-[15px] text-pretty", dim)}>
            {late ? "The delivery deadline has passed. You can get all your money back now, below." : SUB[s]}
          </p>
          {s === "created" && <Loader2 className="mt-1 size-5 animate-spin text-brand" />}
        </div>

        <dl
          className={cn(
            "mt-5 flex flex-col gap-2.5 rounded-2xl p-4 text-sm",
            s === "funded" ? "bg-paper/[0.07] ring-1 ring-paper/10" : "bg-ink/[0.04] ring-1 ring-ink/[0.07]"
          )}
        >
          <div className="flex items-end justify-between gap-3">
            <dt className={dim}>
              {s === "delivered"
                ? "Paid to the seller"
                : s === "refunded" || s === "cancelled"
                ? "Returned to you"
                : s === "funded"
                ? "Held for you"
                : "Amount"}
            </dt>
            <dd className="font-display text-4xl leading-none">
              <CountUp value={Number(order.total) / 1e6} duration={1.2} delay={0.3} />
            </dd>
          </div>
          {open && (
            <div className="flex items-center justify-between gap-3">
              <dt className={cn("flex items-center gap-1.5", dim)}>
                <Clock className="size-3.5" /> Delivery deadline
              </dt>
              <dd className={cn("font-mono font-semibold tabular-nums", expired && (s === "funded" ? "text-lime" : "text-seal"))}>
                {expired ? "passed" : `${fmtDuration(left ?? 0)} left`}
              </dd>
            </div>
          )}
        </dl>
      </motion.section>

      <motion.section
        className="paper-card p-5"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
      >
        <Timeline status={s} />
      </motion.section>

      {s === "funded" && !expired && (
        <motion.section
          className="paper-card flex flex-col gap-4 p-5"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.16 }}
        >
          <h2 className="font-display text-[2rem] leading-none text-ink">Your delivery QR</h2>
          <DeliveryQr orderId={orderId} />
        </motion.section>
      )}

      {open && (
        <motion.section
          className={cn("paper-card flex flex-col gap-3 p-5", expired && "ring-2 ring-lime")}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.22 }}
        >
          <p className="flex gap-2.5 text-[15px] text-ink">
            <RotateCcw className="mt-1 size-4 shrink-0 text-muted-foreground" />
            <span>
              {expired ? (
                "The deadline has passed. Tap below to get your full payment back."
              ) : (
                <>
                  Not delivered by <span className="font-semibold">{deadlineText}</span>? From then on you can get all your money back here.
                </>
              )}
            </span>
          </p>
          <Button
            size="lg"
            variant={expired ? "default" : "outline"}
            className={cn("press h-13 rounded-2xl text-base font-semibold", expired && "cta-lime bg-lime text-ink hover:bg-lime")}
            disabled={!expired || refunding}
            onClick={refund}
          >
            {refunding && <Loader2 className="size-4 animate-spin" />}
            {expired ? "Get my money back" : `Refund available in ${fmtDuration(left ?? 0)}`}
          </Button>
          {expired && order.status === "funded" && (
            <p className="text-[13px] text-muted-foreground">
              If your order arrives now and you&apos;re happy with it, the delivery can still be confirmed.
            </p>
          )}
        </motion.section>
      )}

      <motion.section
        className="flex flex-col"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE, delay: 0.28 }}
      >
        <div className="perforate-t h-3 bg-card" />
        <div className="flex flex-col bg-card px-5 pt-2 pb-3">
          <p className="flex items-center justify-between pb-1 text-[13px] text-muted-foreground">
            <span className="font-semibold text-ink">Receipts</span>
            <span>Public record · test mode</span>
          </p>
          {sigs.create && <ReceiptLink href={explorerTx(sigs.create)} icon={FilePlus2} label="Order created" />}
          {sigs.fund && <ReceiptLink href={explorerTx(sigs.fund)} icon={Lock} label="Payment received and held" />}
          {settleSig && (
            <ReceiptLink
              href={explorerTx(settleSig)}
              icon={order.status === "delivered" ? PackageCheck : RotateCcw}
              label={order.status === "delivered" ? "Delivered, seller paid" : "Money returned to you"}
            />
          )}
          <ReceiptLink href={explorerAddr(order.orderPda)} icon={Landmark} label="Where your money is held" />
        </div>
        <div className="perforate-b h-3 bg-card" />
      </motion.section>
    </main>
  );
}
