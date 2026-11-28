"use client";

import dynamic from "next/dynamic";

const Checkout = dynamic(() => import("./checkout"), {
  ssr: false,
  loading: () => <div className="skeleton h-64 rounded-[1.75rem]" />,
});

export default function CheckoutClient(props: { listingId: string; totalBase: number }) {
  return <Checkout {...props} />;
}
