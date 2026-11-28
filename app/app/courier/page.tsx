"use client";

import dynamic from "next/dynamic";

const CourierApp = dynamic(() => import("./courier-app"), { ssr: false });

export default function CourierPage() {
  return <CourierApp />;
}
