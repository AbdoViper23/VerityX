"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Download,
  FilePlus2,
  Hourglass,
  Landmark,
  Loader2,
  Lock,
  PackageCheck,
  QrCode,
  Receipt,
  RotateCcw,
  SearchX,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { StatusBadge, fmtDuration, useCountdown } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  deliveryStorageKey,
  encodeQr,
  explorerAddr,
  explorerTx,
  fmtUsd,
  type ListingView,
  type OrderStatus,
  type OrderView,
} from "@/lib/verityx";

type Data = {
  order: OrderView;
  listing: ListingView | null;
  sigs: { create: string | null; fund: string | null; settle: string | null };
};

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "created", label: "Order created" },
  { key: "funded", label: "Money protected" },
  { key: "delivered", label: "Delivered" },
];

function Timeline({ status }: { status: OrderStatus }) {
  const reached = (k: OrderStatus) =>
    k === "created" ||
    (k === "funded" && status !== "created") ||
    (k === "delivered" && status === "delivered");
  const steps = status === "refunded" || status === "cancelled"
    ? [...STEPS.slice(0, 2), { key: status, label: status === "refunded" ? "Refunded" : "Cancelled & refunded" }]
    : STEPS;
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const on = reached(s.key) || s.key === status;
        const last = i === steps.length - 1;
        const nextOn = !last && (reached(steps[i + 1].key) || steps[i + 1].key === status);
        const bad = on && (s.key === "refunded" || s.key === "cancelled");
        return (
          <li key={s.key} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && (
              <span
                aria-hidden
                className={`absolute top-6 bottom-0 left-[11px] w-0.5 rounded-full ${nextOn ? "bg-brand" : "bg-border"}`}
              />
            )}
            <span
              className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full ${
                bad
                  ? "bg-amber-500 text-white"
                  : on
                    ? "bg-brand text-white"
                    : "border-2 border-dashed border-border bg-card"
              }`}
            >
              {on && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className={`pt-0.5 text-sm ${on ? "font-medium" : "text-muted-foreground"}`}>{s.label}</span>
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
      <p className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
        <Smartphone className="mt-0.5 size-4 shrink-0" />
        Your delivery QR is stored on the device you paid with. Open this page there.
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
    <div className="flex flex-col items-center gap-4">
      <p className="flex w-full items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm font-medium text-amber-900">
        <AlertTriangle className="size-5 shrink-0" /> Check your item BEFORE showing the QR.
      </p>
      <div className="relative rounded-3xl bg-gradient-to-b from-brand/15 to-brand/5 p-3">
        <div ref={wrap} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5">
          <QRCodeCanvas value={url} size={240} marginSize={2} level="M" style={{ display: "block", width: "min(240px, 62vw)", height: "auto" }} />
        </div>
      </div>
      <p className="text-center text-xs text-muted-foreground">Show this to the courier. Turn up your screen brightness if it won&apos;t scan.</p>
      <Button variant="outline" className="h-11 rounded-xl px-5" onClick={download}>
        <Download className="size-4" /> Download QR
      </Button>
    </div>
  );
}

const HERO: Record<OrderStatus, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  created: { icon: Hourglass, tone: "bg-muted text-muted-foreground" },
  funded: { icon: ShieldCheck, tone: "bg-accent text-brand" },
  delivered: { icon: PackageCheck, tone: "bg-sky-50 text-sky-700" },
  refunded: { icon: RotateCcw, tone: "bg-amber-50 text-amber-700" },
  cancelled: { icon: XCircle, tone: "bg-muted text-muted-foreground" },
};

function ReceiptLink({ href, icon: Icon, label }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <a
      className="group flex min-h-12 items-center gap-3 border-b py-2 text-sm last:border-b-0"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </span>
      <span className="flex-1 font-medium">{label}</span>
      <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
    const s = await fetch(`/api/orders/${orderId}/sync`, { method: "POST" }).catch(() => null);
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
      const res = await fetch(`/api/orders/${orderId}/refund`, { method: "POST" });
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
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <SearchX className="size-6" />
        </span>
        <p className="text-lg font-semibold">Order not found.</p>
        <p className="text-sm text-muted-foreground">Check the link you were sent, or open it on the device you paid with.</p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-5">
        <div className="flex h-48 items-center justify-center rounded-2xl border bg-card">
          <Loader2 className="size-6 animate-spin text-brand" />
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      </main>
    );
  }

  const { order, listing, sigs } = data;
  const open = order.status === "created" || order.status === "funded";
  const expired = left !== undefined && left <= 0;
  const hero = HERO[order.status];
  const settleSig = sigs.settle ?? refundSig;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-5 pb-10">
      <Card className="gap-5 rounded-2xl py-5">
        <CardHeader className="flex flex-row items-start gap-3 px-5">
          <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${hero.tone}`}>
            <hero.icon className="size-6" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <CardTitle className="truncate text-lg font-semibold">{listing?.title ?? "Your order"}</CardTitle>
            <StatusBadge status={order.status} />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 px-5">
          {order.status === "funded" && (
            <p className="flex gap-2.5 rounded-xl bg-accent p-3.5 text-sm leading-snug font-medium text-accent-foreground">
              <ShieldCheck className="size-5 shrink-0" />
              Your money is safe. The seller gets paid only when you show this QR to the courier.
            </p>
          )}
          {order.status === "created" && (
            <p className="flex items-center gap-2.5 rounded-xl bg-muted p-3.5 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Waiting for your payment to arrive…
            </p>
          )}
          <Timeline status={order.status} />
          <dl className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3.5 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Total paid into escrow</dt>
              <dd className="text-lg font-semibold tabular-nums">{fmtUsd(order.total)}</dd>
            </div>
            {open && (
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="size-4" /> Delivery deadline
                </dt>
                <dd className={`font-medium tabular-nums ${expired ? "text-amber-700" : ""}`}>
                  {expired ? "passed" : fmtDuration(left ?? 0)}
                </dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      {order.status === "funded" && !expired && (
        <Card className="gap-4 rounded-2xl py-5">
          <CardHeader className="px-5">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold">
              <QrCode className="size-5 text-brand" /> Delivery QR
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <DeliveryQr orderId={orderId} />
          </CardContent>
        </Card>
      )}

      {open && (
        <Card className={`rounded-2xl py-5 ${expired ? "ring-2 ring-brand/40" : ""}`}>
          <CardContent className="flex flex-col gap-3 px-5">
            <p className="flex gap-2.5 text-sm">
              <RotateCcw className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                Not delivered by <span className="font-medium">{new Date(order.deadline * 1000).toLocaleString()}</span>? Get your
                money back instantly.
              </span>
            </p>
            <Button
              size="lg"
              variant={expired ? "default" : "outline"}
              className="h-12 rounded-xl text-base"
              disabled={!expired || refunding}
              onClick={refund}
            >
              {refunding && <Loader2 className="size-4 animate-spin" />}
              {expired ? "Get my money back" : `Refund available in ${fmtDuration(left ?? 0)}`}
            </Button>
            {expired && order.status === "funded" && (
              <p className="text-xs text-muted-foreground">If the courier arrives first and you approve, they can still confirm.</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="gap-2 rounded-2xl py-4">
        <CardHeader className="px-5">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Receipt className="size-4 text-brand" /> On-chain receipts (Solana devnet)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col px-5">
          {sigs.create && <ReceiptLink href={explorerTx(sigs.create)} icon={FilePlus2} label="Order created" />}
          {sigs.fund && <ReceiptLink href={explorerTx(sigs.fund)} icon={Lock} label="Payment locked in escrow" />}
          {settleSig && (
            <ReceiptLink
              href={explorerTx(settleSig)}
              icon={order.status === "delivered" ? PackageCheck : RotateCcw}
              label={order.status === "delivered" ? "Delivered & paid out" : "Settled"}
            />
          )}
          <ReceiptLink href={explorerAddr(order.orderPda)} icon={Landmark} label="Escrow account" />
        </CardContent>
      </Card>
    </main>
  );
}
