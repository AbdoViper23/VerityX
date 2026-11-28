"use client";

// Throwaway Pollar spike (docs/04_POLLAR.md §4). Delete or hide before submission.
import dynamic from "next/dynamic";

const SpikeApp = dynamic(() => import("./spike-app"), {
  ssr: false,
  loading: () => <p className="p-4">Loading Pollar…</p>,
});

export default function SpikePage() {
  return <SpikeApp />;
}
