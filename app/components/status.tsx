"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, BadgeCheck, CircleDashed, PackageCheck, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CountUp } from "@/components/motion";
import { explorerTx, type OrderStatus } from "@/lib/verityx";

const LABEL: Record<OrderStatus, string> = {
  created: "Awaiting payment",
  funded: "Protected",
  delivered: "Delivered",
  refunded: "Refunded",
  cancelled: "Cancelled",
};
const TONE: Record<OrderStatus, string> = {
  created: "bg-muted text-muted-foreground ring-border",
  funded: "bg-ink text-lime ring-ink",
  delivered: "bg-lime text-ink ring-ink/10",
  refunded: "bg-seal/10 text-seal ring-seal/25",
  cancelled: "bg-muted text-muted-foreground ring-border",
};
const ICON: Record<OrderStatus, React.ComponentType<{ className?: string }>> = {
  created: CircleDashed,
  funded: ShieldCheck,
  delivered: PackageCheck,
  refunded: RotateCcw,
  cancelled: XCircle,
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const Icon = ICON[status];
  return (
    <Badge
      className={`${TONE[status]} h-6 shrink-0 gap-1.5 border-0 px-2.5 font-mono text-[10.5px] tracking-[0.1em] uppercase ring-1 ring-inset`}
    >
      <Icon />
      {LABEL[status]}
    </Badge>
  );
}

export function TxLink({ sig, label }: { sig: string | null | undefined; label: string }) {
  if (!sig) return null;
  return (
    <a
      className="group inline-flex min-h-8 items-center gap-1 font-mono text-[12px] font-medium tracking-wide text-brand uppercase underline-offset-4 hover:underline"
      href={explorerTx(sig)}
      target="_blank"
      rel="noreferrer"
    >
      {label}
      <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
  const stats = [
    { value: r.refunded, label: "expired" },
    { value: r.cancelled, label: "cancelled" },
  ];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-end gap-3">
        <span className="font-display text-[2.6rem] leading-[0.8] text-ink">
          <CountUp value={r.delivered} prefix="" decimals={0} duration={1.1} />
        </span>
        <span className="flex flex-col pb-0.5">
          <span className="flex items-center gap-1 text-[13px] font-semibold text-ink">
            <BadgeCheck className="size-4 text-brand" />
            {r.delivered === 1 ? "delivery" : "deliveries"} completed
          </span>
          <span className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground uppercase">verified on-chain</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
        {stats.map((s) => (
          <span key={s.label} className="rounded-full bg-card px-2 py-0.5 text-muted-foreground ring-1 ring-ink/10 ring-inset">
            <span className="font-semibold text-ink tabular-nums">{s.value}</span> {s.label}
          </span>
        ))}
        <span className="rounded-full bg-card px-2 py-0.5 text-muted-foreground ring-1 ring-ink/10 ring-inset">
          <span className="font-semibold text-ink tabular-nums">${vol.toFixed(0)}</span> volume
        </span>
      </div>
    </div>
  );
}
