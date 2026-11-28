"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown, Clock, Copy, Inbox, Loader2, Plus, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AccountChip, LoginGate, PollarShell } from "@/components/pollar";
import { PageColumn, PageTitle } from "@/components/site-chrome";
import { ReputationBadge, StatusBadge, TxLink } from "@/components/status";
import { EASE, Guilloche, Stamp } from "@/components/motion";
import { Button } from "@/components/ui/button";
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
  // Live preview of what the buyer will pay (display only).
  const [preview, setPreview] = useState(0);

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

  function onFormInput(e: React.FormEvent<HTMLFormElement>) {
    const f = new FormData(e.currentTarget);
    const n = (v: FormDataEntryValue | null) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    setPreview(n(f.get("price")) + n(f.get("fee")));
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {result ? (
        <LinkReady
          key="ready"
          result={result}
          copied={copied}
          onCopy={async () => {
            await navigator.clipboard.writeText(result.url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          onAnother={() => setResult(null)}
        />
      ) : (
        <motion.section
          key="form"
          className="paper-card flex flex-col gap-6 p-5 sm:p-6"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
          transition={{ duration: 0.55, ease: EASE }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[2rem] leading-none text-ink">New payment link</h2>
            <span className="font-mono text-[10.5px] tracking-[0.16em] text-muted-foreground uppercase">~20 sec</span>
          </div>
          <form onSubmit={submit} onInput={onFormInput} className="flex flex-col gap-5">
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
                  className="h-12 w-full appearance-none rounded-[0.8rem] border border-ink/15 bg-paper/60 pr-10 pl-10 text-base transition-[border-color,box-shadow,background-color] outline-none hover:border-ink/30 focus-visible:border-ink focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-lime/50"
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

            <div className="mt-1 flex items-center justify-between rounded-2xl border border-dashed border-ink/20 px-4 py-3">
              <span className="font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">Buyer pays</span>
              <motion.span
                key={preview.toFixed(2)}
                className="font-display text-3xl leading-none text-ink tabular-nums"
                initial={{ y: 6, opacity: 0.4 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3, ease: EASE }}
              >
                ${preview.toFixed(2)}
              </motion.span>
            </div>

            <Button type="submit" size="lg" className="press h-14 rounded-2xl text-base font-semibold" disabled={busy}>
              {busy ? <Loader2 className="size-5 animate-spin" /> : null}
              {busy ? "Creating your link…" : "Create protected link"}
              {!busy && <ArrowRight className="size-4" />}
            </Button>
          </form>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

function LinkReady({
  result,
  copied,
  onCopy,
  onAnother,
}: {
  result: { url: string; title: string; total: number };
  copied: boolean;
  onCopy: () => void;
  onAnother: () => void;
}) {
  const text = `${result.title} — $${result.total.toFixed(2)}. Pay safely with VerityX: your money is held until delivery. ${result.url}`;
  const ref = useRef<HTMLElement>(null);
  // Bring the freshly minted link into view (the form was long).
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => clearTimeout(t);
  }, []);
  return (
    <motion.section
      ref={ref}
      className="flex scroll-mt-20 flex-col"
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      {/* Ticket head */}
      <div className="surface-ink relative isolate overflow-hidden rounded-t-[1.75rem] px-6 pt-6 pb-7">
        <Guilloche className="pointer-events-none absolute -top-20 -right-20 -z-10 size-60 text-paper/15" draw />
        <Stamp className="text-lime" delay={0.25}>
          <Check className="size-3.5" strokeWidth={3} /> Link ready
        </Stamp>
        <p className="mt-5 line-clamp-2 font-display text-[2rem] leading-[1.02]">{result.title}</p>
        <p className="mt-2 font-mono text-sm text-paper/70">
          Buyer pays <span className="font-semibold text-lime tabular-nums">${result.total.toFixed(2)}</span> · held until delivery
        </p>
      </div>
      {/* Ticket stub */}
      <div className="perforate-t -mt-px flex flex-col gap-3 rounded-b-[1.75rem] bg-card px-6 pt-6 pb-6 shadow-[0_18px_40px_-24px_color-mix(in_oklch,var(--ink)_40%,transparent)] ring-1 ring-ink/[0.06]">
        <p className="rounded-xl bg-paper px-3.5 py-3 font-mono text-[12.5px] leading-relaxed break-all text-ink/80 ring-1 ring-ink/10">{result.url}</p>
        <a
          className="press flex h-13 items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-semibold text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.15),0_10px_24px_-12px_#25D366] hover:bg-[#1fbd5a]"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
        >
          <WhatsAppIcon /> Share on WhatsApp
        </a>
        <Button variant="outline" className="press h-12 rounded-2xl text-base font-semibold" onClick={onCopy}>
          {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="ghost" className="h-11 rounded-2xl text-muted-foreground" onClick={onAnother}>
          <Plus className="size-4" /> Create another link
        </Button>
      </div>
    </motion.section>
  );
}

const inputCls =
  "h-12 rounded-[0.8rem] border-ink/15 bg-paper/60 px-3.5 transition-[border-color,box-shadow,background-color] hover:border-ink/30 focus-visible:border-ink focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-lime/50";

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
      <Label htmlFor={htmlFor} className="gap-1.5 text-[13px] font-semibold text-ink">
        {label}
        {optional && <span className="font-mono text-[10px] font-normal tracking-wider text-muted-foreground uppercase">optional</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function MoneyInput(props: React.ComponentProps<"input">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-muted-foreground">$</span>
      <Input type="number" inputMode="decimal" step="0.01" placeholder="0.00" className={`${inputCls} pl-7 font-mono tabular-nums`} {...props} />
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
      <div className="paper-card flex flex-col gap-3 p-5">
        <div className="skeleton h-6 w-36 rounded-lg" />
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
      </div>
    );
  }
  return (
    <OrdersView
      orders={data.orders}
      listings={data.listings}
      reputation={data.reputation}
      busyId={busyId}
      onCancel={cancel}
    />
  );
}

/** Presentational orders panel (exported for UI previews). */
export function OrdersView({
  orders,
  listings,
  reputation,
  busyId,
  onCancel,
}: {
  orders: OrderMirror[];
  listings: ListingView[];
  reputation: Reputation;
  busyId: string | null;
  onCancel: (id: string) => void;
}) {
  const titles = new Map(listings.map((l) => [l.id, l.title]));
  return (
    <motion.section
      className="paper-card flex flex-col gap-5 p-5 sm:p-6"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE, delay: 0.1 }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[2rem] leading-none text-ink">Your orders</h2>
        <span className="font-mono text-[10.5px] tracking-[0.16em] text-muted-foreground uppercase">live · 10s</span>
      </div>
      <div className="rounded-2xl bg-paper p-4 ring-1 ring-ink/[0.07]">
        <ReputationBadge r={reputation} />
      </div>
      <div className="flex flex-col gap-2.5">
        {orders.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink/20 px-4 py-9 text-center">
            <Inbox className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No orders yet. Share your link!</p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {orders.map((o, i) => (
            <motion.div
              key={o.id}
              layout
              className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-ink/10"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.45, ease: EASE, delay: Math.min(i, 6) * 0.05 }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate font-semibold text-ink">{titles.get(o.listingId) ?? "Order"}</span>
                  <span className="font-mono text-lg font-semibold text-ink tabular-nums">{fmtUsd(o.totalBase)}</span>
                </div>
                <StatusBadge status={o.status} />
              </div>
              {(o.createSig || o.fundSig || o.settleSig) && (
                <div className="flex flex-wrap items-center gap-x-4 border-t border-dashed border-ink/15 pt-2">
                  <TxLink sig={o.createSig} label="created" />
                  <TxLink sig={o.fundSig} label="funded" />
                  <TxLink sig={o.settleSig} label="settled" />
                </div>
              )}
              {(o.status === "created" || o.status === "funded") && (
                <Button
                  variant="outline"
                  className="press h-10 self-start rounded-xl border-seal/30 text-seal hover:border-seal/60 hover:bg-seal/5 hover:text-seal"
                  disabled={busyId === o.id}
                  onClick={() => onCancel(o.id)}
                >
                  {busyId === o.id ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                  Cancel &amp; refund buyer
                </Button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}

function Seller() {
  const [refreshKey, setRefreshKey] = useState(0);
  return (
    <PageColumn>
      <PageTitle eyebrow="For sellers" title="Sell to anyone. Get paid for sure." subtitle="Create a protected payment link, share it in your chat, get paid at the door." />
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
