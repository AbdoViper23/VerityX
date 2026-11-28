"use client";

import dynamic from "next/dynamic";

// Pollar runs client-only (DPoP keys live in the browser).
const SellerApp = dynamic(() => import("./seller-app"), {
  ssr: false,
  loading: () => (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-6">
      <div className="skeleton h-24 w-3/4 rounded-2xl" />
      <div className="skeleton h-72 rounded-[1.75rem]" />
    </main>
  ),
});

export default function SellPage() {
  return <SellerApp />;
}
