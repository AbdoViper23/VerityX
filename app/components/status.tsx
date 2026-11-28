"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { explorerTx, type OrderStatus } from "@/lib/verityx";

const LABEL: Record<OrderStatus, string> = {
  created: "Awaiting payment",
  funded: "Protected",
  delivered: "Delivered",
  refunded: "Refunded",
  cancelled: "Cancelled",
};
const TONE: Record<OrderStatus, string> = {
  created: "bg-zinc-100 text-zinc-800",
  funded: "bg-emerald-100 text-emerald-800",
  delivered: "bg-blue-100 text-blue-800",
  refunded: "bg-amber-100 text-amber-800",
  cancelled: "bg-zinc-200 text-zinc-700",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge className={`${TONE[status]} border-0`}>{LABEL[status]}</Badge>;
}

export function TxLink({ sig, label }: { sig: string | null | undefined; label: string }) {
  if (!sig) return null;
  return (
    <a className="text-sm text-blue-700 underline underline-offset-2" href={explorerTx(sig)} target="_blank" rel="noreferrer">
      {label} ↗
    </a>
  );
}

/** Seconds until `deadline` (unix seconds), ticking every second. */
export function useCountdown(deadline: number | undefined) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return deadline === undefined ? undefined : deadline - now;
}

export function fmtDuration(secs: number) {
  if (secs <= 0) return "0s";
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

export function ReputationBadge({ r }: { r: { delivered: number; refunded: number; cancelled: number; volume: string } }) {
  const vol = Number(r.volume) / 1e6;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-medium text-emerald-700">✓ {r.delivered} delivered</span>
      <span className="text-muted-foreground">{r.refunded} expired</span>
      <span className="text-muted-foreground">{r.cancelled} cancelled</span>
      <span className="text-muted-foreground">${vol.toFixed(0)} volume</span>
      <span className="text-xs text-muted-foreground">· on-chain</span>
    </div>
  );
}
