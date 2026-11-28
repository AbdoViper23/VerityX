"use client";

import "@pollar/react/styles.css";
import { useEffect, useEffectEvent, useState } from "react";
import { PollarProvider, usePollar } from "@pollar/react";
import type { PollarClientConfig } from "@pollar/core";
import { Check, Copy, Loader2, Lock, LogOut, Mail, Plus, RefreshCw, Wallet } from "lucide-react";
import { toast } from "sonner";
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
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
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

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

const gateCard = "flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-foreground/[0.03]";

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
      <div className={`${gateCard} animate-in fade-in-0 slide-in-from-bottom-2 duration-300`}>
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold tracking-tight">{title}</p>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex flex-col gap-2.5">
          <Button
            size="lg"
            variant="outline"
            className="h-12 gap-3 rounded-xl bg-card text-base shadow-xs"
            onClick={() => pollar.login({ provider: "google" })}
          >
            <GoogleIcon /> Continue with Google
          </Button>
          <Button size="lg" variant="outline" className="h-12 gap-3 rounded-xl bg-card text-base shadow-xs" onClick={() => pollar.openLoginModal()}>
            <Mail className="size-5 text-muted-foreground" /> Continue with email
          </Button>
        </div>
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Secured by Pollar · no seed phrase, no wallet app needed
        </p>
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className={gateCard}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Wallet className="size-5" />
          </span>
          <div>
            <p className="font-semibold">Setting up your account…</p>
            <p className="text-sm text-muted-foreground">One last step to get your secure account ready.</p>
          </div>
        </div>
        <Button size="lg" className="h-12 rounded-xl text-base" onClick={() => void pollar.createWallet().catch(() => {})}>
          Create my wallet
        </Button>
      </div>
    );
  }

  if (!address) {
    return (
      <div className={`${gateCard} flex-row items-center text-sm`}>
        <Loader2 className="size-5 animate-spin text-brand" />
        <span>Preparing your wallet ({provisioning?.toLowerCase()})…</span>
      </div>
    );
  }

  return <>{children(address)}</>;
}

function useUsdcBalance() {
  const { pollar, address } = useSolanaAccount();
  const state = pollar.walletBalance;
  const refreshNow = useEffectEvent(() => {
    void pollar.refreshWalletBalance().catch(() => {});
  });
  useEffect(() => {
    if (!address) return;
    const t = setTimeout(refreshNow, 0);
    return () => clearTimeout(t);
  }, [address]);

  const record = state.step === "loaded" ? state.data.balances.find((b) => b.chain === "SOLANA" && b.code === "USDC") : undefined;
  const value = record?.balance != null && !Number.isNaN(Number(record.balance)) ? `$${Number(record.balance).toFixed(2)}` : "—";
  return { value, loading: state.step === "loading", refresh: () => void pollar.refreshWalletBalance().catch(() => {}) };
}

export function AccountChip() {
  const { pollar, address } = useSolanaAccount();
  const balance = useUsdcBalance();
  const [copied, setCopied] = useState(false);
  if (!pollar.isAuthenticated || !address) return null;
  const email = pollar.getClient().getUserProfile()?.mail;
  const initial = (email?.[0] ?? "•").toUpperCase();

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address!);
      setCopied(true);
      toast.success("Address copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy — long-press to select it instead");
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3.5 shadow-sm shadow-foreground/[0.03]">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
          {initial}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{email ?? "Your account"}</span>
          <span className="font-mono text-xs text-muted-foreground" title={address}>
            {shortAddr(address)}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-10 text-muted-foreground"
          aria-label="Log out"
          title="Log out"
          onClick={() => pollar.logout()}
        >
          <LogOut className="size-4" />
        </Button>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
        <div className="flex flex-col">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">USDC balance</span>
          <span className="text-base font-semibold tabular-nums">{balance.value}</span>
        </div>
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-10 text-muted-foreground"
          aria-label="Refresh balance"
          title="Refresh balance"
          onClick={balance.refresh}
        >
          <RefreshCw className={`size-4 ${balance.loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 rounded-xl" onClick={copyAddress}>
          {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy address"}
        </Button>
        <Button variant="secondary" className="h-11 rounded-xl" onClick={() => pollar.openReceiveModal()}>
          <Plus className="size-4" /> Add funds
        </Button>
      </div>
    </div>
  );
}
