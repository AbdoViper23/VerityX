"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Keypair, Transaction } from "@solana/web3.js";
import bs58 from "bs58";
import {
  AlertCircle,
  ArrowUpRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Info,
  Loader2,
  Package,
  PackageCheck,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import { PageTitle } from "@/components/site-chrome";
import { StatusBadge } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { decodeQr, explorerTx, fmtUsd, type ListingView, type OrderView, type QrPayload } from "@/lib/verityx";

type Loaded = { order: OrderView; listing: ListingView | null };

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
      <div className="relative overflow-hidden rounded-2xl bg-black">
        <video ref={video} className="aspect-square w-full object-cover" muted playsInline />
        <div aria-hidden className="pointer-events-none absolute inset-[14%]">
          <span className="absolute top-0 left-0 size-8 rounded-tl-xl border-t-4 border-l-4 border-white" />
          <span className="absolute top-0 right-0 size-8 rounded-tr-xl border-t-4 border-r-4 border-white" />
          <span className="absolute bottom-0 left-0 size-8 rounded-bl-xl border-b-4 border-l-4 border-white" />
          <span className="absolute right-0 bottom-0 size-8 rounded-br-xl border-r-4 border-b-4 border-white" />
          <span className="animate-scan absolute inset-x-2 top-0 h-0.5 rounded-full bg-brand shadow-[0_0_12px_2px_var(--brand)]" />
        </div>
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-medium text-white/90">Point at the buyer&apos;s delivery QR</p>
      </div>
      {error && (
        <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <CameraOff className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export default function CourierApp() {
  // A phone camera opening the QR URL lands here with the payload in the hash (client-only component).
  const [payload, setPayload] = useState<QrPayload | null>(() =>
    window.location.hash.length > 1 ? decodeQr(window.location.hash) : null,
  );
  const [scanning, setScanning] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(() =>
    window.location.hash.length > 1 && !decodeQr(window.location.hash) ? "This is not an VerityX delivery QR." : null,
  );
  const [busy, setBusy] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);

  const accept = useCallback((text: string) => {
    setScanning(false);
    const p = decodeQr(text);
    if (!p) return setError("This is not an VerityX delivery QR.");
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
        body: JSON.stringify({ orderId: payload.o, tx: tx.serialize({ requireAllSignatures: false }).toString("base64") }),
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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-5 pb-10">
      <PageTitle eyebrow="For couriers" title="Courier" subtitle="Scan the buyer's QR to confirm delivery and release the payment." />

      {signature && o ? (
        <Card className="animate-in fade-in-0 zoom-in-95 rounded-2xl py-8 ring-2 ring-brand/30 duration-300">
          <CardContent className="flex flex-col items-center gap-4 px-5 text-center">
            <span className="relative flex size-20 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-brand/20 [animation-iteration-count:2]" />
              <span className="relative flex size-20 items-center justify-center rounded-full bg-brand text-white shadow-lg shadow-brand/30">
                <CheckCircle2 className="size-11" />
              </span>
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-2xl font-semibold tracking-tight">Delivered ✓</p>
              <p className="text-[15px] text-muted-foreground">
                Seller paid <span className="font-semibold text-foreground tabular-nums">{fmtUsd(sellerGets)}</span>
                {o.courier && Number(o.courierFee) > 0 ? (
                  <>
                    {" "}· You earned <span className="font-semibold text-brand tabular-nums">{fmtUsd(o.courierFee)}</span>
                  </>
                ) : (
                  ""
                )}
              </p>
            </div>
            <a
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline"
              href={explorerTx(signature)}
              target="_blank"
              rel="noreferrer"
            >
              View the payout transaction <ArrowUpRight className="size-4" />
            </a>
            <Button
              size="lg"
              variant="outline"
              className="h-12 w-full rounded-xl text-base"
              onClick={() => {
                setSignature(null);
                setPayload(null);
                setData(null);
              }}
            >
              <ScanLine className="size-5" /> Next delivery
            </Button>
          </CardContent>
        </Card>
      ) : !payload ? (
        <Card className="rounded-2xl py-5">
          <CardContent className="flex flex-col gap-4 px-5">
            {scanning ? (
              <Scanner onResult={accept} />
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-dots bg-muted/50 px-4 py-8 text-center">
                  <span className="flex size-16 items-center justify-center rounded-2xl bg-card text-brand shadow-sm ring-1 ring-border">
                    <ScanLine className="size-8" />
                  </span>
                  <ol className="flex flex-col gap-1.5 text-left text-sm">
                    <li className="flex items-center gap-2">
                      <span className="flex size-5 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">1</span>
                      Let the buyer check the item first.
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="flex size-5 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">2</span>
                      Then scan the QR on their phone.
                    </li>
                  </ol>
              </div>
            )}
            {!scanning && (
              <Button size="lg" className="h-14 rounded-xl text-base shadow-md shadow-brand/20" onClick={() => setScanning(true)}>
                <Camera className="size-5" /> Scan delivery QR
              </Button>
            )}
          </CardContent>
        </Card>
      ) : !data ? (
        !error && (
          <div className="flex h-48 items-center justify-center rounded-2xl border bg-card">
            <Loader2 className="size-6 animate-spin text-brand" />
          </div>
        )
      ) : (
        <Card className="gap-4 rounded-2xl py-5 animate-in fade-in-0 slide-in-from-bottom-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3 px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-brand">
                <Package className="size-5" />
              </span>
              <CardTitle className="truncate text-lg font-semibold">{data.listing?.title ?? "Order"}</CardTitle>
            </div>
            <StatusBadge status={data.order.status} />
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-5">
            <dl className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Held in escrow</dt>
                <dd className="font-semibold tabular-nums">{fmtUsd(data.order.total)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Seller receives</dt>
                <dd className="tabular-nums">{fmtUsd(sellerGets)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-dashed pt-2.5">
                <dt className="text-muted-foreground">Courier fee</dt>
                <dd className={data.order.courier ? "font-semibold text-brand tabular-nums" : "text-muted-foreground"}>
                  {data.order.courier ? fmtUsd(data.order.courierFee) : "to seller"}
                </dd>
              </div>
            </dl>
            {data.order.status === "funded" ? (
              <Button size="lg" className="h-14 rounded-xl text-base shadow-md shadow-brand/20" disabled={busy} onClick={confirmDelivery}>
                {busy ? <Loader2 className="size-5 animate-spin" /> : <PackageCheck className="size-5" />} Confirm delivery
              </Button>
            ) : (
              <p className="flex gap-2 rounded-xl bg-muted p-3.5 text-sm">
                <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                This order is {data.order.status} — nothing to confirm.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {error && (
        <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 animate-in fade-in-0">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      {payload && !signature && (
        <Button variant="ghost" className="h-11 rounded-xl text-muted-foreground" onClick={() => { setPayload(null); setData(null); setError(null); }}>
          <RotateCcw className="size-4" /> Scan a different QR
        </Button>
      )}
    </main>
  );
}
