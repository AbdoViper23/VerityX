// Pollar research spike (docs/04_POLLAR.md §4). Hidden in production; set ENABLE_SPIKE=1 to open it.
import { notFound } from "next/navigation";
import SpikeLoader from "./spike-loader";

export default function SpikePage() {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_SPIKE !== "1") notFound();
  return <SpikeLoader />;
}
