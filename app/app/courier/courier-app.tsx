"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Keypair, Transaction } from "@solana/web3.js";
import bs58 from "bs58";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, ArrowUpRight, Camera, CameraOff, Info, Loader2, Package, PackageCheck, RotateCcw, ScanLine } from "lucide-react";
import { cn } from "cn";
import { PageTitle } from "@/components/site-chrome";
import { StatusBadge } from "@/components/status";
import { CountUp, EASE } from "@/components/motion";
import { VaultSeal } from "@/components/vault-seal";
import { Button } from "@/components/ui/button";
import { decodeQr, explorerTx, fmtUsd, type ListingView, type OrderView, type QrPayload } from "@/lib/verityx";

type Loaded = { order: OrderView; listing: ListingView | null };

const CORNERS = [
  "top-0 left-0 rounded-tl-2xl border-t-4 border-l-4",
  "top-0 right-0 rounded-tr-2xl border-t-4 border-r-4",
  "bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4",
  "right-0 bottom-0 rounded-br-2xl border-r-4 border-b-4",
];

function Scanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let controls: IScannerControls | undefined;
    let stopped = false;
    const reader = new BrowserQRCodeReader();
    reader
      .decodeFromConstraints({ video: { facingMode: "environment" } }, video.current!, (res) => {
        if (res && !stopped) {
          stopped = true;
          controls?.stop();
          onResult(res.getText());
        }
      })
      .then((c) => {
        controls = c;
        if (stopped) c.stop();
      })
      .catch((e) => setError(`Camera unavailable: ${(e as Error).message}`));
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [onResult]);
  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-[1.5rem] bg-ink">
        <video ref={video} className="aspect-square w-full object-cover" muted playsInline />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_42%,color-mix(in_oklch,var(--ink)_65%,transparent)_75%)]"
        />
        <div aria-hidden className="animate-breathe pointer-events-none absolute inset-[14%]">
          {CORNERS.map((c) => (
            <span key={c} className={cn("absolute size-10 border-lime", c)} />
          ))}
          <span className="animate-scan absolute inset-x-3 top-0 h-0.5 rounded-full bg-lime shadow-[0_0_14px_3px_var(--lime)]" />
        </div>
        <p className="absolute inset-x-0 bottom-4 text-center font-mono text-[11px] tracking-[0.14em] text-paper/90 uppercase">
          Point at the buyer&apos;s delivery QR
        </p>
      </div>
      {error && (
        <p className="flex gap-2 rounded-2xl border border-seal/25 bg-seal/[0.06] p-3 text-sm text-ink">
          <CameraOff className="mt-0.5 size-4 shrink-0 text-seal" />
          {error}
        </p>
      )}
    </div>
  );
}

const NOTHING_TO_CONFIRM: Partial<Record<OrderView["status"], string>> = {
  created: "The buyer hasn't paid yet, so there's nothing to confirm.",
  delivered: "Already delivered. The seller has been paid.",
  refunded: "The buyer was refunded (the deadline passed). Nothing to confirm.",
  cancelled: "The seller cancelled this order and the buyer was refunded.",
};

const card = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10, transition: { duration: 0.2 } },
  transition: { duration: 0.5, ease: EASE },
};

export default function CourierApp() {
  // A phone camera opening the QR URL lands here with the payload in the hash (client-only component).
  const [payload, setPayload] = useState<QrPayload | null>(() => (window.location.hash.length > 1 ? decodeQr(window.location.hash) : null));
  const [scanning, setScanning] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(() =>
    window.location.hash.length > 1 && !decodeQr(window.location.hash) ? "This is not a VerityX delivery QR." : null
  );
  const [busy, setBusy] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);

  const accept = useCallback((text: string) => {
    setScanning(false);
    const p = decodeQr(text);
    if (!p) return setError("This is not a VerityX delivery QR.");
    setError(null);
    setData(null);
    setPayload(p);
  }, []);

  // Don't leave the delivery secret in the address bar / history.
  useEffect(() => {
    if (window.location.hash.length > 1) history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!payload) return;
    fetch(`/api/orders/${payload.o}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setData(d);
      })
      .catch((e) => setError((e as Error).message));
  }, [payload]);

  async function confirmDelivery() {
    if (!payload || !data) return;
    setBusy(true);
    setError(null);
    try {
      const kp = Keypair.fromSecretKey(bs58.decode(payload.k));
      if (kp.publicKey.toBase58() !== data.order.deliveryKey) throw new Error("This QR does not match the order.");
      const r1 = await fetch(`/api/orders/${payload.o}/confirm-tx`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deliveryPubkey: kp.publicKey.toBase58() }),
      });
      const d1 = await r1.json();
      if (!r1.ok) throw new Error(d1.error);
      const tx = Transaction.from(Buffer.from(d1.tx, "base64"));
      tx.partialSign(kp); // relayer (fee payer) signs server-side after validation
      const r2 = await fetch("/api/relay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          orderId: payload.o,
          tx: tx.serialize({ requireAllSignatures: false }).toString("base64"),
        }),
      });
      const d2 = await r2.json();
      if (!r2.ok) throw new Error(d2.error);
      setSignature(d2.signature);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const o = data?.order;
  const sellerGets = o ? Number(o.price) - Number(o.platformFee) + (o.courier ? 0 : Number(o.courierFee)) : 0;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-6 pb-12">
      <PageTitle
        eyebrow="For whoever delivers"
        title="Confirm a delivery"
        subtitle="For the courier, or the seller delivering in person. Scanning the buyer's QR pays the seller automatically."
      />

      <AnimatePresence mode="wait" initial={false}>
        {signature && o ? (
          <motion.section
            key="done"
            className="relative isolate flex flex-col items-center gap-5 overflow-hidden rounded-[1.75rem] bg-lime px-5 py-8 text-center text-ink shadow-xl shadow-lime/30"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div className="w-32">
              <VaultSeal state="released" className="text-ink/45" inverse />
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-display text-5xl leading-none">Delivered.</p>
              <p className="text-[15px] text-ink/70">The payment has been released. You can hand over the item and go.</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2">
              <div className="flex flex-col items-center gap-1 rounded-2xl bg-ink/[0.06] p-3 ring-1 ring-ink/10">
                <span className="text-xs opacity-70">Seller got</span>
                <CountUp value={sellerGets / 1e6} className="font-display text-3xl leading-none" delay={0.3} />
              </div>
              <div className="flex flex-col items-center gap-1 rounded-2xl bg-ink p-3 text-lime">
                <span className="text-xs opacity-70">Courier got</span>
                {o.courier && Number(o.courierFee) > 0 ? (
                  <CountUp value={Number(o.courierFee) / 1e6} className="font-display text-3xl leading-none" delay={0.45} />
                ) : (
                  <span className="pt-1 text-sm leading-tight">No courier · fee went to seller</span>
                )}
              </div>
            </div>
            <a
              className="inline-flex min-h-11 items-center gap-1.5 font-mono text-[12px] font-semibold tracking-wide uppercase underline-offset-4 hover:underline"
              href={explorerTx(signature)}
              target="_blank"
              rel="noreferrer"
            >
              View the payment receipt <ArrowUpRight className="size-4" />
            </a>
            <Button
              size="lg"
              className="press h-13 w-full rounded-2xl text-base font-semibold"
              onClick={() => {
                setSignature(null);
                setPayload(null);
                setData(null);
              }}
            >
              <ScanLine className="size-5" /> Next delivery
            </Button>
          </motion.section>
        ) : !payload ? (
          <motion.section key="scan" className="flex flex-col gap-4" {...card}>
            {scanning ? (
              <Scanner onResult={accept} />
            ) : (
              <div className="surface-ink flex flex-col items-center gap-5 rounded-[1.75rem] px-5 pt-7 pb-5 text-center">
                <div className="animate-breathe relative flex size-24 items-center justify-center">
                  {CORNERS.map((c) => (
                    <span key={c} className={cn("absolute size-7 border-lime", c)} />
                  ))}
                  <ScanLine className="size-10 text-paper" strokeWidth={1.5} />
                </div>
                <ol className="flex w-full flex-col gap-2 text-left text-[15px]">
                  {[
                    "Let the buyer check the item first.",
                    "Scan the QR on the buyer's phone.",
                    "Tap Confirm delivery. The seller is paid right away.",
                  ].map((t, i) => (
                    <li key={t} className="flex items-center gap-3 rounded-2xl bg-paper/[0.07] px-3.5 py-3 ring-1 ring-paper/10">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-lime font-mono text-[11px] font-bold text-ink">
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {!scanning && (
              <>
                <Button
                  size="lg"
                  className="press cta-lime h-15 rounded-2xl bg-lime text-ink hover:bg-lime text-base font-semibold"
                  onClick={() => setScanning(true)}
                >
                  <Camera className="size-5" /> Scan delivery QR
                </Button>
                <p className="text-center text-[13px] text-pretty text-muted-foreground">
                  No login needed. Scanning never sends money to you, unless you&apos;re the courier the seller added to the order.
                </p>
              </>
            )}
          </motion.section>
        ) : !data ? (
          !error && (
            <motion.div key="loading" className="surface-ink flex h-56 items-center justify-center rounded-[1.75rem]" {...card}>
              <VaultSeal state="locked" className="w-32 text-paper/50" />
            </motion.div>
          )
        ) : (
          <motion.section key="order" className="flex flex-col" {...card}>
            <div className="flex flex-col gap-4 rounded-t-[1.75rem] bg-card px-5 pt-5 pb-6 ring-1 ring-ink/[0.07]">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime">
                  <Package className="size-5" />
                </span>
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <h2 className="line-clamp-2 font-display text-[1.75rem] leading-[1.02] text-ink">{data.listing?.title ?? "Order"}</h2>
                  <StatusBadge status={data.order.status} />
                </div>
              </div>
              <dl className="flex flex-col gap-2.5 font-mono text-[13px]">
                <div className="flex items-end justify-between gap-3 border-b border-dashed border-ink/15 pb-3">
                  <dt className="font-sans text-sm text-muted-foreground">Money held</dt>
                  <dd className="font-display text-4xl leading-none text-ink tabular-nums">{fmtUsd(data.order.total)}</dd>
                </div>
                <div className="flex items-baseline gap-2">
                  <dt className="text-muted-foreground">Seller receives</dt>
                  <span aria-hidden className="flex-1 border-b border-dotted border-ink/20" />
                  <dd className="text-ink tabular-nums">{fmtUsd(sellerGets)}</dd>
                </div>
                <div className="flex items-baseline gap-2">
                  <dt className="text-muted-foreground">Delivery fee</dt>
                  <span aria-hidden className="flex-1 border-b border-dotted border-ink/20" />
                  <dd
                    className={data.order.courier ? "rounded bg-lime px-1.5 font-semibold text-ink tabular-nums" : "text-muted-foreground"}
                  >
                    {data.order.courier ? `${fmtUsd(data.order.courierFee)} to courier` : "goes to seller"}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="perforate-b h-3 bg-card" />
            <div className="mt-3">
              {data.order.status === "funded" ? (
                <div className="flex flex-col gap-2">
                  <p className="text-center text-[13px] text-muted-foreground">Has the buyer checked the item? Then confirm.</p>
                  <Button
                    size="lg"
                    className="press relative h-15 w-full overflow-hidden rounded-2xl text-base font-semibold"
                    disabled={busy}
                    onClick={confirmDelivery}
                  >
                    {!busy && <span aria-hidden className="animate-shimmer pointer-events-none absolute inset-0 opacity-50" />}
                    {busy ? <Loader2 className="size-5 animate-spin" /> : <PackageCheck className="size-5" />}
                    {busy ? "Paying the seller…" : "Confirm delivery"}
                  </Button>
                </div>
              ) : (
                <p className="flex gap-2 rounded-2xl bg-card p-3.5 text-sm text-ink ring-1 ring-ink/10">
                  <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  {NOTHING_TO_CONFIRM[data.order.status] ?? "Nothing to confirm for this order."}
                </p>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.p
            className="flex gap-2 rounded-2xl border border-seal/25 bg-seal/[0.06] p-3.5 text-sm text-ink"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0, x: [0, -6, 5, -3, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-seal" />
            <span className="min-w-0 break-words">{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
      {payload && !signature && (
        <Button
          variant="ghost"
          className="h-11 rounded-2xl text-muted-foreground"
          onClick={() => {
            setPayload(null);
            setData(null);
            setError(null);
          }}
        >
          <RotateCcw className="size-4" /> Scan a different QR
        </Button>
      )}
    </main>
  );
}
