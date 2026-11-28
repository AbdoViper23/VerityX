import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const steps = [
  { title: "Seller sends a link", body: "Create a protected payment link and paste it in WhatsApp or Instagram." },
  { title: "Buyer pays, money is held", body: "Log in with Google or email and pay in USDC. Funds sit in an on-chain escrow." },
  { title: "Courier scans, everyone is paid", body: "The buyer shows a QR at the door. One Solana transaction pays seller and courier." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8 px-4 py-12">
      <section className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">VerityX</h1>
        <p className="text-lg text-muted-foreground">
          Pay strangers online like it&apos;s cash on delivery.
        </p>
        <Link href="/sell" className={buttonVariants({ size: "lg" })}>
          Start selling
        </Link>
      </section>
      <section className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <Card key={s.title}>
            <CardHeader>
              <CardTitle>
                {i + 1}. {s.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">{s.body}</CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
}
