"use client";

import dynamic from "next/dynamic";

const Checkout = dynamic(() => import("./checkout"), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-xl bg-muted" />,
});

export default function CheckoutClient(props: { listingId: string; totalBase: number }) {
  return <Checkout {...props} />;
}
