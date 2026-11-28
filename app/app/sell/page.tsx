"use client";

import dynamic from "next/dynamic";

// Pollar runs client-only (DPoP keys live in the browser).
const SellerApp = dynamic(() => import("./seller-app"), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-muted-foreground">Loading…</p>,
});

export default function SellPage() {
  return <SellerApp />;
}
