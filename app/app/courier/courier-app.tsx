"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Keypair, Transaction } from "@solana/web3.js";
import bs58 from "bs58";
import { Camera, CheckCircle2, Loader2 } from "lucide-react";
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
      <video ref={video} className="aspect-square w-full rounded-xl bg-black object-cover" muted playsInline />
      {error && <p className="text-sm text-red-700">{error}</p>}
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
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Courier</h1>

      {signature && o ? (
        <Card className="border-emerald-300">
          <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
            <CheckCircle2 className="size-14 text-emerald-600" />
            <p className="text-xl font-semibold">Delivered ✓</p>
            <p>
              Seller paid {fmtUsd(sellerGets)}
              {o.courier && Number(o.courierFee) > 0 ? ` · You earned ${fmtUsd(o.courierFee)}` : ""}
            </p>
            <a className="text-sm text-blue-700 underline" href={explorerTx(signature)} target="_blank" rel="noreferrer">
              View the payout transaction ↗
            </a>
            <Button
              variant="outline"
              onClick={() => {
                setSignature(null);
                setPayload(null);
                setData(null);
              }}
            >
              Next delivery
            </Button>
          </CardContent>
        </Card>
      ) : !payload ? (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-4">
            <p className="text-sm text-muted-foreground">
              Let the buyer check the item first. Then scan the QR on their phone.
            </p>
            {scanning ? (
              <Scanner onResult={accept} />
            ) : (
              <Button size="lg" className="h-14 text-base" onClick={() => setScanning(true)}>
                <Camera className="size-5" /> Scan delivery QR
              </Button>
            )}
          </CardContent>
        </Card>
      ) : !data ? (
        !error && (
          <div className="flex justify-center p-6">
            <Loader2 className="size-6 animate-spin" />
          </div>
        )
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="truncate">{data.listing?.title ?? "Order"}</CardTitle>
            <StatusBadge status={data.order.status} />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <dl className="grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Held in escrow</dt>
              <dd className="text-right">{fmtUsd(data.order.total)}</dd>
              <dt className="text-muted-foreground">Seller receives</dt>
              <dd className="text-right">{fmtUsd(sellerGets)}</dd>
              <dt className="text-muted-foreground">Courier fee</dt>
              <dd className="text-right">{data.order.courier ? fmtUsd(data.order.courierFee) : "to seller"}</dd>
            </dl>
            {data.order.status === "funded" ? (
              <Button size="lg" className="h-14 text-base" disabled={busy} onClick={confirmDelivery}>
                {busy && <Loader2 className="size-5 animate-spin" />} Confirm delivery
              </Button>
            ) : (
              <p className="rounded-lg bg-muted p-3 text-sm">This order is {data.order.status} — nothing to confirm.</p>
            )}
          </CardContent>
        </Card>
      )}

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {payload && !signature && (
        <Button variant="ghost" onClick={() => { setPayload(null); setData(null); setError(null); }}>
          Scan a different QR
        </Button>
      )}
    </main>
  );
}
