"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, CheckCircle2, ChevronDown, Clock, Copy, Inbox, Link2, Loader2, Plus, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AccountChip, LoginGate, PollarShell } from "@/components/pollar";
import { PageColumn, PageTitle } from "@/components/site-chrome";
import { ReputationBadge, StatusBadge, TxLink } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtUsd, type ListingView, type OrderMirror, type Reputation } from "@/lib/verityx";

const WINDOWS = [
  { label: "2 minutes (demo)", minutes: 2 },
  { label: "1 hour", minutes: 60 },
  { label: "1 day", minutes: 1440 },
  { label: "3 days", minutes: 4320 },
  { label: "7 days", minutes: 10080 },
];

function CreateListing({ seller, onCreated }: { seller: string; onCreated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; title: string; total: number } | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sellerAddress: seller,
          title: f.get("title"),
          description: f.get("description"),
          imageUrl: f.get("imageUrl"),
          priceUsd: f.get("price"),
          deliveryFeeUsd: f.get("fee") || 0,
          courierAddress: f.get("courier"),
          deliveryWindowMinutes: f.get("window"),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult({
        url: data.url,
        title: data.listing.title,
        total: data.listing.priceUsd + data.listing.deliveryFeeUsd,
      });
      onCreated();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const text = `${result.title} — $${result.total.toFixed(2)}. Pay safely with VerityX: your money is held until delivery. ${result.url}`;
    return (
      <Card className="animate-in fade-in-0 zoom-in-95 gap-5 rounded-2xl py-6 duration-300">
        <CardHeader className="flex flex-col items-center gap-3 px-5 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent text-brand">
            <CheckCircle2 className="size-7" />
          </span>
          <div className="flex flex-col gap-1">
            <CardTitle className="text-lg font-semibold">Your payment link is ready</CardTitle>
            <p className="text-sm text-muted-foreground">
              {result.title} · <span className="font-medium text-foreground tabular-nums">${result.total.toFixed(2)}</span>
            </p>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-5">
          <p className="rounded-xl border border-dashed bg-muted/60 p-3 font-mono text-[13px] leading-relaxed break-all">{result.url}</p>
          <a
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#1fbd5a] active:translate-y-px"
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
          >
            <WhatsAppIcon /> Share on WhatsApp
          </a>
          <Button
            variant="outline"
            className="h-12 rounded-xl text-base"
            onClick={async () => {
              await navigator.clipboard.writeText(result.url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}
          </Button>
          <Button variant="ghost" className="h-11 rounded-xl text-muted-foreground" onClick={() => setResult(null)}>
            <Plus className="size-4" /> Create another link
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gap-5 rounded-2xl py-5">
      <CardHeader className="px-5">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <Link2 className="size-5 text-brand" /> New payment link
        </CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <Field label="What are you selling?" htmlFor="title">
            <Input id="title" name="title" required maxLength={120} placeholder="White sneakers, size 42" className={inputCls} />
          </Field>
          <Field label="Description" htmlFor="description" optional>
            <Input id="description" name="description" maxLength={1000} placeholder="Condition, colour, size…" className={inputCls} />
          </Field>
          <Field label="Photo URL" htmlFor="imageUrl" optional hint="Shown in the WhatsApp preview and on the checkout page.">
            <Input id="imageUrl" name="imageUrl" type="url" placeholder="https://…" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (USD)" htmlFor="price">
              <MoneyInput id="price" name="price" min="0.01" required />
            </Field>
            <Field label="Delivery fee" htmlFor="fee">
              <MoneyInput id="fee" name="fee" min="0" defaultValue="0" />
            </Field>
          </div>
          <Field label="Delivery window" htmlFor="window" hint="Not delivered in time → the buyer can get a refund.">
            <div className="relative">
              <Clock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <select
                id="window"
                name="window"
                defaultValue="4320"
                className="h-12 w-full appearance-none rounded-xl border border-input bg-background pr-10 pl-10 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {WINDOWS.map((w) => (
                  <option key={w.minutes} value={w.minutes}>
                    {w.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            </div>
          </Field>
          <Field label="Courier payout address" htmlFor="courier" optional hint="Leave empty and the delivery fee goes to you.">
            <Input id="courier" name="courier" placeholder="Courier's Solana address" className={`${inputCls} font-mono text-sm`} />
          </Field>
          <Button type="submit" size="lg" className="mt-1 h-13 rounded-xl text-base shadow-sm shadow-brand/20" disabled={busy}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <ShieldCheck className="size-5" />} Create link
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const inputCls = "h-12 rounded-xl bg-background px-3.5";

function Field({
  label,
  htmlFor,
  optional,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor} className="gap-1.5">
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function MoneyInput(props: React.ComponentProps<"input">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">$</span>
      <Input type="number" inputMode="decimal" step="0.01" placeholder="0.00" className={`${inputCls} pl-7 tabular-nums`} {...props} />
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41z" />
    </svg>
  );
}

function MyOrders({ seller, refreshKey }: { seller: string; refreshKey: number }) {
  const [data, setData] = useState<{ orders: OrderMirror[]; listings: ListingView[]; reputation: Reputation } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/sellers/${seller}/orders`);
    if (res.ok) setData(await res.json());
  }, [seller]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 10_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load, refreshKey]);

  async function cancel(id: string) {
    if (!confirm("Cancel this order and refund the buyer?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/orders/${id}/cancel`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sellerAddress: seller }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast.success("Order cancelled, buyer refunded");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
        <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  const titles = new Map(data.listings.map((l) => [l.id, l.title]));
  return (
    <Card className="gap-4 rounded-2xl py-5">
      <CardHeader className="flex flex-col gap-3 px-5">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <Inbox className="size-5 text-brand" /> Your orders
        </CardTitle>
        <div className="w-full rounded-xl bg-muted/70 p-3">
          <ReputationBadge r={data.reputation} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 px-5">
        {data.orders.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center">
            <Inbox className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No orders yet. Share your link!</p>
          </div>
        )}
        {data.orders.map((o) => (
          <div key={o.id} className="flex flex-col gap-2.5 rounded-xl border bg-background p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{titles.get(o.listingId) ?? "Order"}</span>
                <span className="text-base font-semibold tabular-nums">{fmtUsd(o.totalBase)}</span>
              </div>
              <StatusBadge status={o.status} />
            </div>
            {(o.createSig || o.fundSig || o.settleSig) && (
              <div className="flex flex-wrap items-center gap-x-4 border-t pt-1.5">
                <TxLink sig={o.createSig} label="created" />
                <TxLink sig={o.fundSig} label="funded" />
                <TxLink sig={o.settleSig} label="settled" />
              </div>
            )}
            {(o.status === "created" || o.status === "funded") && (
              <Button
                variant="outline"
                className="h-10 self-start rounded-lg text-destructive hover:bg-destructive/5 hover:text-destructive"
                disabled={busyId === o.id}
                onClick={() => cancel(o.id)}
              >
                {busyId === o.id ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                Cancel &amp; refund buyer
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Seller() {
  const [refreshKey, setRefreshKey] = useState(0);
  return (
    <PageColumn>
      <PageTitle eyebrow="For sellers" title="Sell with VerityX" subtitle="Create a protected payment link in 20 seconds." />
      <LoginGate title="Log in to get paid" subtitle="Your payouts land in your Pollar account.">
        {(address) => (
          <div className="flex flex-col gap-4">
            <AccountChip />
            <CreateListing seller={address} onCreated={() => setRefreshKey((k) => k + 1)} />
            <MyOrders seller={address} refreshKey={refreshKey} />
          </div>
        )}
      </LoginGate>
    </PageColumn>
  );
}

export default function SellerApp() {
  return (
    <PollarShell>
      <Seller />
    </PollarShell>
  );
}
