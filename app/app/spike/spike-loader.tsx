"use client";

import dynamic from "next/dynamic";

const SpikeApp = dynamic(() => import("./spike-app"), {
  ssr: false,
  loading: () => <p className="p-4">Loading Pollar…</p>,
});

export default function SpikeLoader() {
  return <SpikeApp />;
}
