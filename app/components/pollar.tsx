"use client";

import "@pollar/react/styles.css";
import { PollarProvider, usePollar } from "@pollar/react";
import type { PollarClientConfig } from "@pollar/core";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shortAddr } from "@/lib/verityx";

const API_KEY = process.env.NEXT_PUBLIC_POLLAR_API_KEY ?? "";
// Module scope: PollarProvider locks the client at first render.
const clientConfig: PollarClientConfig = { apiKey: API_KEY };

export const pollarConfigured = () => API_KEY.length > 0;

export function PollarShell({ children }: { children: React.ReactNode }) {
  // Children use usePollar(), which throws outside the provider — never render them unconfigured.
  if (!pollarConfigured()) {
    return (
      <div className="mx-4 mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        Login and payments are unavailable: Pollar is not configured (NEXT_PUBLIC_POLLAR_API_KEY).
      </div>
    );
  }
  return <PollarProvider client={clientConfig}>{children}</PollarProvider>;
}

/** The logged-in user's Pollar-managed Solana wallet (null until login + provisioning). */
export function useSolanaAccount() {
  const p = usePollar();
  const wallet = p.wallets.find((w) => w.chain === "SOLANA") ?? null;
  const provisioning = wallet && "provisioning" in wallet ? wallet.provisioning : undefined;
  const address = wallet && provisioning !== "CREATING" ? wallet.address : null;
  return { pollar: p, wallet, address, provisioning };
}

/** Login card: Google one-tap button + Pollar modal (email OTP etc.). Renders children once a Solana address exists. */
export function LoginGate({
  title = "Log in to continue",
  subtitle,
  children,
}: {
  title?: string;
  subtitle?: string;
  children: (address: string) => React.ReactNode;
}) {
  const { pollar, wallet, address, provisioning } = useSolanaAccount();

  if (!pollar.isAuthenticated) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <div>
          <p className="font-medium">{title}</p>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        <Button size="lg" className="h-12 text-base" onClick={() => pollar.login({ provider: "google" })}>
          Continue with Google
        </Button>
        <Button size="lg" variant="outline" className="h-12 text-base" onClick={() => pollar.openLoginModal()}>
          Continue with email
        </Button>
        <p className="text-center text-xs text-muted-foreground">Secured by Pollar · no seed phrase, no crypto wallet needed</p>
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <p className="font-medium">Setting up your account…</p>
        <Button size="lg" className="h-12" onClick={() => void pollar.createWallet().catch(() => {})}>
          Create my wallet
        </Button>
      </div>
    );
  }

  if (!address) {
    return (
      <div className="flex items-center gap-2 rounded-xl border bg-card p-4 text-sm">
        <Loader2 className="size-4 animate-spin" /> Preparing your wallet ({provisioning?.toLowerCase()})…
      </div>
    );
  }

  return <>{children(address)}</>;
}

export function AccountChip() {
  const { pollar, address } = useSolanaAccount();
  if (!pollar.isAuthenticated || !address) return null;
  const email = pollar.getClient().getUserProfile()?.mail;
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-xs">
      <span className="truncate">
        {email ? `${email} · ` : ""}
        <span className="font-mono">{shortAddr(address)}</span>
      </span>
      <button className="flex items-center gap-1 text-muted-foreground" onClick={() => pollar.logout()}>
        <LogOut className="size-3" /> Log out
      </button>
    </div>
  );
}
