"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { AlertTriangle, Download, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { StatusBadge, TxLink, fmtDuration, useCountdown } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  deliveryStorageKey,
  encodeQr,
  explorerAddr,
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
    <ol className="flex flex-col gap-2">
      {steps.map((s) => {
        const on = reached(s.key) || s.key === status;
        return (
          <li key={s.key} className="flex items-center gap-2 text-sm">
            <span className={`size-3 rounded-full ${on ? "bg-emerald-600" : "bg-zinc-300"}`} />
            <span className={on ? "font-medium" : "text-muted-foreground"}>{s.label}</span>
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
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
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
    <div className="flex flex-col items-center gap-3">
      <p className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-900">
        <AlertTriangle className="size-4 shrink-0" /> Check your item BEFORE showing the QR.
      </p>
      <div ref={wrap} className="rounded-xl bg-white p-4">
        <QRCodeCanvas value={url} size={240} marginSize={2} level="M" />
      </div>
      <Button variant="outline" onClick={download}>
        <Download className="size-4" /> Download QR
      </Button>
    </div>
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

  if (notFound) return <main className="p-6 text-center">Order not found.</main>;
  if (!data) {
    return (
      <main className="flex justify-center p-10">
        <Loader2 className="size-6 animate-spin" />
      </main>
    );
  }

  const { order, listing, sigs } = data;
  const open = order.status === "created" || order.status === "funded";
  const expired = left !== undefined && left <= 0;

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="truncate">{listing?.title ?? "Your order"}</CardTitle>
          <StatusBadge status={order.status} />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {order.status === "funded" && (
            <p className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
              <ShieldCheck className="size-5 shrink-0" />
              Your money is safe. The seller gets paid only when you show this QR to the courier.
            </p>
          )}
          {order.status === "created" && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Waiting for your payment to arrive…
            </p>
          )}
          <Timeline status={order.status} />
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Total paid into escrow</dt>
            <dd className="text-right font-medium">{fmtUsd(order.total)}</dd>
            {open && (
              <>
                <dt className="text-muted-foreground">Delivery deadline</dt>
                <dd className="text-right">{expired ? "passed" : fmtDuration(left ?? 0)}</dd>
              </>
            )}
          </dl>
        </CardContent>
      </Card>

      {order.status === "funded" && !expired && (
        <Card>
          <CardHeader>
            <CardTitle>Delivery QR</CardTitle>
          </CardHeader>
          <CardContent>
            <DeliveryQr orderId={orderId} />
          </CardContent>
        </Card>
      )}

      {open && (
        <Card>
          <CardContent className="flex flex-col gap-2">
            <p className="text-sm">
              Not delivered by {new Date(order.deadline * 1000).toLocaleString()}? Get your money back instantly.
            </p>
            <Button size="lg" variant={expired ? "default" : "outline"} className="h-12" disabled={!expired || refunding} onClick={refund}>
              {refunding && <Loader2 className="size-4 animate-spin" />}
              {expired ? "Get my money back" : `Refund available in ${fmtDuration(left ?? 0)}`}
            </Button>
            {expired && order.status === "funded" && (
              <p className="text-xs text-muted-foreground">If the courier arrives first and you approve, they can still confirm.</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="flex flex-col gap-1">
          <p className="text-sm font-medium">On-chain receipts (Solana devnet)</p>
          <TxLink sig={sigs.create} label="Order created" />
          <TxLink sig={sigs.fund} label="Payment locked in escrow" />
          <TxLink sig={sigs.settle ?? refundSig} label={order.status === "delivered" ? "Delivered & paid out" : "Settled"} />
          <a className="text-sm text-blue-700 underline underline-offset-2" href={explorerAddr(order.orderPda)} target="_blank" rel="noreferrer">
            Escrow account ↗
          </a>
        </CardContent>
      </Card>
    </main>
  );
}
