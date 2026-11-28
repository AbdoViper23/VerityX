"use client";

import dynamic from "next/dynamic";

// Client-only: the delivery secret lives in localStorage.
const OrderApp = dynamic(() => import("./order-app"), { ssr: false });

export default function OrderClient({ orderId }: { orderId: string }) {
  return <OrderApp orderId={orderId} />;
}
