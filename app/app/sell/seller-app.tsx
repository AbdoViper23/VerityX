"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { AccountChip, LoginGate, PollarShell } from "@/components/pollar";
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
      <Card>
        <CardHeader>
          <CardTitle>Your payment link is ready</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="break-all rounded-lg bg-muted p-3 font-mono text-sm">{result.url}</p>
          <a
            className="flex h-12 items-center justify-center gap-2 rounded-lg bg-[#25D366] font-medium text-white"
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle className="size-5" /> Share on WhatsApp
          </a>
          <Button
            variant="outline"
            className="h-12"
            onClick={async () => {
              await navigator.clipboard.writeText(result.url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
          </Button>
          <Button variant="ghost" onClick={() => setResult(null)}>
            Create another link
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New payment link</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">What are you selling?</Label>
            <Input id="title" name="title" required maxLength={120} placeholder="White sneakers, size 42" className="h-11" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description (optional)</Label>
            <Input id="description" name="description" maxLength={1000} className="h-11" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="imageUrl">Photo URL (optional, https://…)</Label>
            <Input id="imageUrl" name="imageUrl" type="url" placeholder="https://…" className="h-11" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="price">Price (USD)</Label>
              <Input id="price" name="price" type="number" inputMode="decimal" min="0.01" step="0.01" required className="h-11" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fee">Delivery fee (USD)</Label>
              <Input id="fee" name="fee" type="number" inputMode="decimal" min="0" step="0.01" defaultValue="0" className="h-11" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="window">Delivery window</Label>
            <select id="window" name="window" defaultValue="4320" className="h-11 rounded-lg border bg-background px-3 text-sm">
              {WINDOWS.map((w) => (
                <option key={w.minutes} value={w.minutes}>
                  {w.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Not delivered in time → the buyer can get a refund.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="courier">Courier payout address (optional)</Label>
            <Input id="courier" name="courier" placeholder="Solana address — empty: delivery fee goes to you" className="h-11 font-mono text-xs" />
          </div>
          <Button type="submit" size="lg" className="h-12 text-base" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />} Create link
          </Button>
        </form>
      </CardContent>
    </Card>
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

  if (!data) return null;
  const titles = new Map(data.listings.map((l) => [l.id, l.title]));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your orders</CardTitle>
        <ReputationBadge r={data.reputation} />
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {data.orders.length === 0 && <p className="text-sm text-muted-foreground">No orders yet. Share your link!</p>}
        {data.orders.map((o) => (
          <div key={o.id} className="flex flex-col gap-1 rounded-lg border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium">{titles.get(o.listingId) ?? "Order"}</span>
              <StatusBadge status={o.status} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>{fmtUsd(o.totalBase)}</span>
              <TxLink sig={o.createSig} label="created" />
              <TxLink sig={o.fundSig} label="funded" />
              <TxLink sig={o.settleSig} label="settled" />
            </div>
            {(o.status === "created" || o.status === "funded") && (
              <Button variant="outline" size="sm" className="self-start" disabled={busyId === o.id} onClick={() => cancel(o.id)}>
                Cancel & refund buyer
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
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold">Sell with VerityX</h1>
        <p className="text-sm text-muted-foreground">Create a protected payment link in 20 seconds.</p>
      </div>
      <LoginGate title="Log in to get paid" subtitle="Your payouts land in your Pollar account.">
        {(address) => (
          <div className="flex flex-col gap-4">
            <AccountChip />
            <CreateListing seller={address} onCreated={() => setRefreshKey((k) => k + 1)} />
            <MyOrders seller={address} refreshKey={refreshKey} />
          </div>
        )}
      </LoginGate>
    </main>
  );
}

export default function SellerApp() {
  return (
    <PollarShell>
      <Seller />
    </PollarShell>
  );
}
