"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Inbox,
  Link2,
  Loader2,
  Plus,
  ScanLine,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { AccountChip, LoginGate, PollarShell } from "@/components/pollar";
import { PageColumn, PageTitle } from "@/components/site-chrome";
import { ReputationBadge, StatusBadge, TxLink } from "@/components/status";
import { EASE, Stamp } from "@/components/motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtUsd, type ListingView, type OrderMirror, type OrderStatus, type Reputation } from "@/lib/verityx";

const WINDOWS = [
  { label: "2 minutes (demo)", minutes: 2 },
  { label: "1 hour", minutes: 60 },
  { label: "1 day", minutes: 1440 },
  { label: "3 days", minutes: 4320 },
  { label: "7 days", minutes: 10080 },
];

type SellerData = { orders: OrderMirror[]; listings: ListingView[]; reputation: Reputation };
type Tab = "links" | "orders" | "new";

const linkUrl = (id: string) => `${window.location.origin}/p/${id}`;
const shareText = (title: string, total: number, url: string) =>
  `${title} — $${total.toFixed(2)}. Pay safely with VerityX: your money is held until delivery. ${url}`;
const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

function windowLabel(minutes: number) {
  const known = WINDOWS.find((w) => w.minutes === minutes);
  if (known) return known.label.replace(" (demo)", "");
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} hours`;
  return `${Math.round(minutes / 1440)} days`;
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Link copied");
    return true;
  } catch {
    toast.error("Couldn't copy — long-press the link to select it");
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* How you get paid                                                    */
/* ------------------------------------------------------------------ */

const PAID_STEPS = [
  { title: "Send the link", text: "Share it with your buyer on WhatsApp." },
  { title: "Buyer pays", text: "We hold the money until delivery." },
  { title: "Deliver & scan", text: "Scan the buyer's QR. You're paid." },
];

export function HowYouGetPaid() {
  return (
    <section aria-label="How you get paid" className="flex flex-col gap-2.5">
      <p className="text-sm font-semibold text-ink">How you get paid</p>
      <ol className="grid grid-cols-3 gap-2">
        {PAID_STEPS.map((s, i) => (
          <li key={s.title} className="flex flex-col gap-1.5 rounded-2xl bg-card p-3 ring-1 ring-ink/[0.08]">
            <span className="flex size-6 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-bold text-lime">
              {i + 1}
            </span>
            <span className="text-[13px] leading-tight font-semibold text-ink">{s.title}</span>
            <span className="text-xs leading-snug text-pretty text-muted-foreground">{s.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

function Tabs({ tab, onTab, links, orders }: { tab: Tab; onTab: (t: Tab) => void; links: number; orders: number }) {
  const items: { key: Tab; label: string; count?: number }[] = [
    { key: "links", label: "My links", count: links },
    { key: "orders", label: "Orders", count: orders },
    { key: "new", label: "New link" },
  ];
  return (
    <div role="tablist" aria-label="Seller sections" className="grid grid-cols-3 gap-1 rounded-2xl bg-ink/[0.06] p-1">
      {items.map((it) => {
        const active = tab === it.key;
        return (
          <button
            key={it.key}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onTab(it.key)}
            className={cn(
              "relative flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "text-ink" : "text-ink/60 hover:text-ink"
            )}
          >
            {active && (
              <motion.span
                layoutId="seller-tab"
                className="absolute inset-0 rounded-xl bg-card shadow-sm ring-1 ring-ink/10"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {it.key === "new" && <Plus className="size-4" />}
              {it.label}
              {it.count !== undefined && (
                <span className={cn("rounded-full px-1.5 font-mono text-[11px] tabular-nums", active ? "bg-ink text-lime" : "bg-ink/10")}>
                  {it.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Create a link                                                       */
/* ------------------------------------------------------------------ */

function CreateListing({ seller, onCreated, onSeeLinks }: { seller: string; onCreated: () => void; onSeeLinks: () => void }) {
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
            if (!(await copyText(result.url))) return;
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          onAnother={() => {
            setResult(null);
            setPreview(0);
          }}
          onSeeLinks={onSeeLinks}
        />
      ) : (
        <motion.section
          key="form"
          className="paper-card flex flex-col gap-5 p-5"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-[1.9rem] leading-none text-ink">New payment link</h2>
            <p className="text-sm text-muted-foreground">Fill this in once. You can send the same link to many buyers.</p>
          </div>
          <form onSubmit={submit} onInput={onFormInput} className="flex flex-col gap-5">
            <Field label="What are you selling?" htmlFor="title">
              <Input id="title" name="title" required maxLength={120} placeholder="White sneakers, size 42" className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price (USD)" htmlFor="price">
                <MoneyInput id="price" name="price" min="0.01" required />
              </Field>
              <Field label="Delivery fee" htmlFor="fee">
                <MoneyInput id="fee" name="fee" min="0" defaultValue="0" />
              </Field>
            </div>
            <Field label="Deliver within" htmlFor="window" hint="If it isn't delivered by then, the buyer can get a full refund.">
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

            {/* Optional fields stay in the form (and in FormData) even while collapsed. */}
            <details className="group rounded-2xl ring-1 ring-ink/10 open:pb-4">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />
                <span className="flex flex-col">
                  <span className="text-sm font-semibold text-ink">More options</span>
                  <span className="text-xs text-muted-foreground">Photo, description, courier</span>
                </span>
                <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="flex flex-col gap-5 px-4 pt-1">
                <Field label="Description" htmlFor="description" optional>
                  <Input id="description" name="description" maxLength={1000} placeholder="Condition, colour, size…" className={inputCls} />
                </Field>
                <Field label="Photo URL" htmlFor="imageUrl" optional hint="Shown on the payment page and in the WhatsApp preview.">
                  <Input id="imageUrl" name="imageUrl" type="url" placeholder="https://…" className={inputCls} />
                </Field>
                <Field
                  label="Courier's account address"
                  htmlFor="courier"
                  optional
                  hint="Only if someone else delivers: they get the delivery fee. Leave empty and the fee goes to you."
                >
                  <Input
                    id="courier"
                    name="courier"
                    placeholder="Paste the courier's address"
                    className={`${inputCls} font-mono text-sm`}
                  />
                </Field>
              </div>
            </details>

            <div className="flex items-center justify-between rounded-2xl bg-paper px-4 py-3 ring-1 ring-ink/10">
              <span className="text-sm font-semibold text-ink">Buyer pays</span>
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
              {busy ? "Creating your link…" : "Create payment link"}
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
  onSeeLinks,
}: {
  result: { url: string; title: string; total: number };
  copied: boolean;
  onCopy: () => void;
  onAnother: () => void;
  onSeeLinks: () => void;
}) {
  const text = shareText(result.title, result.total, result.url);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => clearTimeout(t);
  }, []);
  return (
    <motion.section
      ref={ref}
      className="paper-card flex scroll-mt-20 flex-col gap-4 p-5"
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
    >
      <Stamp className="self-start text-brand" delay={0.2}>
        <Check className="size-3.5" strokeWidth={3} /> Link ready
      </Stamp>
      <div className="flex flex-col gap-1">
        <p className="line-clamp-2 font-display text-[1.9rem] leading-[1.02] text-ink">{result.title}</p>
        <p className="text-sm text-muted-foreground">
          Buyer pays <span className="font-mono font-semibold text-ink tabular-nums">${result.total.toFixed(2)}</span>
        </p>
      </div>
      <p className="text-[15px] text-pretty text-ink">
        <span className="font-semibold">Now send it to your buyer.</span> When they pay, the order shows up under <b>Orders</b>.
      </p>
      <p className="rounded-xl bg-paper px-3.5 py-3 font-mono text-[12.5px] leading-relaxed break-all text-ink/80 ring-1 ring-ink/10">
        {result.url}
      </p>
      <a className={waCls + " h-13"} href={whatsappHref(text)} target="_blank" rel="noreferrer">
        <WhatsAppIcon /> Share on WhatsApp
      </a>
      <Button variant="outline" className="press h-12 rounded-2xl text-base font-semibold" onClick={onCopy}>
        {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" className="h-11 rounded-2xl" onClick={onSeeLinks}>
          <Link2 className="size-4" /> All my links
        </Button>
        <Button variant="ghost" className="h-11 rounded-2xl" onClick={onAnother}>
          <Plus className="size-4" /> Another link
        </Button>
      </div>
    </motion.section>
  );
}

const waCls =
  "press flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-base font-semibold text-white shadow-[inset_0_-2px_0_rgb(0_0_0/0.15)] hover:bg-[#1fbd5a] outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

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
      <Label htmlFor={htmlFor} className="gap-1.5 text-sm font-semibold text-ink">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {hint && <p className="text-[13px] text-pretty text-muted-foreground">{hint}</p>}
    </div>
  );
}

function MoneyInput(props: React.ComponentProps<"input">) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-muted-foreground">$</span>
      <Input
        type="number"
        inputMode="decimal"
        step="0.01"
        placeholder="0.00"
        className={`${inputCls} pl-7 font-mono tabular-nums`}
        {...props}
      />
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

/* ------------------------------------------------------------------ */
/* My links                                                            */
/* ------------------------------------------------------------------ */

const STATUS_ORDER: OrderStatus[] = ["funded", "created", "delivered", "refunded", "cancelled"];

const SELLER_STATUS: Record<OrderStatus, string> = {
  created: "not paid yet",
  funded: "money held",
  delivered: "paid to you",
  refunded: "refunded",
  cancelled: "cancelled",
};

function ListingCard({ listing, orders, index }: { listing: ListingView; orders: OrderMirror[]; index: number }) {
  const [copied, setCopied] = useState(false);
  const url = linkUrl(listing.id);
  const total = listing.priceUsd + listing.deliveryFeeUsd;
  const counts = orders.reduce<Partial<Record<OrderStatus, number>>>((acc, o) => ({ ...acc, [o.status]: (acc[o.status] ?? 0) + 1 }), {});

  return (
    <motion.li
      className="flex flex-col gap-3.5 rounded-2xl bg-card p-4 ring-1 ring-ink/10"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE, delay: Math.min(index, 6) * 0.04 }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="line-clamp-2 text-[17px] leading-snug font-semibold text-ink">{listing.title}</span>
          <span className="text-[13px] text-muted-foreground">
            Created {fmtDate(listing.createdAt)} · deliver within {windowLabel(listing.deliveryWindowMinutes)}
          </span>
        </div>
        <span className="shrink-0 text-right">
          <span className="block font-display text-[1.9rem] leading-none text-ink tabular-nums">${total.toFixed(2)}</span>
          <span className="text-[11px] text-muted-foreground">buyer pays</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
        {orders.length === 0 ? (
          <span className="text-muted-foreground">No orders yet</span>
        ) : (
          <>
            <span className="font-semibold text-ink">
              {orders.length} {orders.length === 1 ? "order" : "orders"}:
            </span>
            {STATUS_ORDER.filter((s) => counts[s]).map((s) => (
              <span
                key={s}
                className={cn(
                  "rounded-full px-2 py-0.5 ring-1 ring-inset",
                  s === "funded"
                    ? "bg-ink text-lime ring-ink"
                    : s === "delivered"
                    ? "bg-lime text-ink ring-ink/10"
                    : "bg-paper text-ink/70 ring-ink/10"
                )}
              >
                {counts[s]} {SELLER_STATUS[s]}
              </span>
            ))}
          </>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          className="press h-11 rounded-xl"
          onClick={async () => {
            if (!(await copyText(url))) return;
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
        <a
          className={waCls + " h-11 rounded-xl text-sm"}
          href={whatsappHref(shareText(listing.title, total, url))}
          target="_blank"
          rel="noreferrer"
        >
          <WhatsAppIcon /> Share
        </a>
        <Link href={`/p/${listing.id}`} target="_blank" className={cn(buttonVariants({ variant: "outline" }), "press h-11 rounded-xl")}>
          <ExternalLink className="size-4" /> Open
        </Link>
      </div>
    </motion.li>
  );
}

function LinksPanel({ data, onNew }: { data: SellerData; onNew: () => void }) {
  const listings = [...data.listings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (listings.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 px-4 py-10 text-center">
        <Link2 className="size-6 text-muted-foreground" />
        <p className="text-[15px] text-ink">You haven&apos;t made a payment link yet.</p>
        <Button className="press h-12 rounded-2xl px-5 text-base font-semibold" onClick={onNew}>
          <Plus className="size-4" /> Create your first link
        </Button>
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Send any link again as often as you like. Each buyer who pays becomes an order.</p>
      <ul className="flex flex-col gap-3">
        {listings.map((l, i) => (
          <ListingCard key={l.id} listing={l} orders={data.orders.filter((o) => o.listingId === l.id)} index={i} />
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const ORDER_HINT: Record<OrderStatus, string> = {
  created: "The buyer opened the link but hasn't paid yet.",
  funded: "Paid and held. Deliver the item, then scan the buyer's QR to get your money.",
  delivered: "Delivered. The money was sent to your account.",
  refunded: "Not delivered before the deadline, so the buyer was refunded.",
  cancelled: "You cancelled this order. The buyer got their money back.",
};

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
    <section className="flex flex-col gap-3">
      <div className="paper-card flex flex-col gap-2 p-4">
        <p className="text-sm font-semibold text-ink">Your reputation</p>
        <ReputationBadge r={reputation} />
        <p className="text-[13px] text-muted-foreground">Buyers see this on your payment page. It grows with every delivery.</p>
      </div>
      <p className="text-[13px] text-muted-foreground">Updates automatically.</p>
      <ul className="flex flex-col gap-3">
        {orders.length === 0 && (
          <li className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink/20 px-4 py-9 text-center">
            <Inbox className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No orders yet. They appear here as soon as a buyer pays.</p>
          </li>
        )}
        <AnimatePresence initial={false}>
          {orders.map((o, i) => (
            <motion.li
              key={o.id}
              layout
              className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-ink/10"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.4, ease: EASE, delay: Math.min(i, 6) * 0.04 }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-semibold text-ink">{titles.get(o.listingId) ?? "Order"}</span>
                  <span className="font-mono text-lg font-semibold text-ink tabular-nums">{fmtUsd(o.totalBase)}</span>
                </div>
                <StatusBadge status={o.status} />
              </div>
              <p className="text-sm text-pretty text-ink/75">{ORDER_HINT[o.status]}</p>
              {o.status === "funded" && (
                <Link href="/courier" className={cn(buttonVariants(), "press h-11 rounded-xl text-sm font-semibold")}>
                  <ScanLine className="size-4" /> Delivering it yourself? Scan the QR
                </Link>
              )}
              {(o.status === "created" || o.status === "funded") && (
                <Button
                  variant="ghost"
                  className="h-10 self-start rounded-xl px-2 text-seal hover:bg-seal/5 hover:text-seal"
                  disabled={busyId === o.id}
                  onClick={() => onCancel(o.id)}
                >
                  {busyId === o.id ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                  Cancel &amp; refund buyer
                </Button>
              )}
              {(o.createSig || o.fundSig || o.settleSig) && (
                <div className="flex flex-wrap items-center gap-x-4 border-t border-dashed border-ink/15 pt-2">
                  <span className="text-xs text-muted-foreground">Receipts:</span>
                  <TxLink sig={o.createSig} label="created" />
                  <TxLink sig={o.fundSig} label="paid" />
                  <TxLink sig={o.settleSig} label="settled" />
                </div>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

/** Logged-in seller dashboard: tabs for links, orders and the create form (exported for UI previews). */
export function SellerDashboard({
  seller,
  data,
  reload,
  busyId,
  onCancel,
}: {
  seller: string;
  data: SellerData | null;
  reload: () => void;
  busyId: string | null;
  onCancel: (id: string) => void;
}) {
  const [picked, setPicked] = useState<Tab | null>(null);
  // Default: the seller's links if they have any, otherwise the create form.
  const tab: Tab | null = picked ?? (data ? (data.listings.length ? "links" : "new") : null);

  return (
    <div className="flex flex-col gap-4">
      {!data || !tab ? (
        <div className="flex flex-col gap-3">
          <div className="skeleton h-13 rounded-2xl" />
          <div className="skeleton h-40 rounded-2xl" />
          <div className="skeleton h-40 rounded-2xl" />
        </div>
      ) : (
        <>
          <Tabs tab={tab} onTab={setPicked} links={data.listings.length} orders={data.orders.length} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
              transition={{ duration: 0.3, ease: EASE }}
            >
              {tab === "links" && <LinksPanel data={data} onNew={() => setPicked("new")} />}
              {tab === "orders" && (
                <OrdersView
                  orders={data.orders}
                  listings={data.listings}
                  reputation={data.reputation}
                  busyId={busyId}
                  onCancel={onCancel}
                />
              )}
              {tab === "new" && (
                <CreateListing
                  seller={seller}
                  onCreated={() => {
                    // Stay on the "link ready" card even though the seller now has links.
                    setPicked("new");
                    reload();
                  }}
                  onSeeLinks={() => setPicked("links")}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

export function SellerHome({ seller }: { seller: string }) {
  const [data, setData] = useState<SellerData | null>(null);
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
  }, [load]);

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

  return (
    <div className="flex flex-col gap-4">
      <AccountChip compact />
      <SellerDashboard seller={seller} data={data} reload={() => void load()} busyId={busyId} onCancel={cancel} />
    </div>
  );
}

function Seller() {
  return (
    <PageColumn className="gap-5">
      <PageTitle title="Get paid safely" subtitle="Make a payment link, send it to your buyer, and get paid when you deliver." />
      <HowYouGetPaid />
      <LoginGate title="Log in to start selling" subtitle="Use Google or email. Money from your sales goes to this account.">
        {(address) => <SellerHome seller={address} />}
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
