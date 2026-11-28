"use client";

import dynamic from "next/dynamic";

// Pollar runs client-only (DPoP keys live in the browser).
const SellerApp = dynamic(() => import("./seller-app"), {
  ssr: false,
  loading: () => (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-5">
      <div className="h-16 w-2/3 animate-pulse rounded-xl bg-muted" />
      <div className="h-56 animate-pulse rounded-2xl bg-muted" />
    </main>
  ),
});

export default function SellPage() {
  return <SellerApp />;
}
