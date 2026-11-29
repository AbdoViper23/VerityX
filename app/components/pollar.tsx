"use client";

import "@pollar/react/styles.css";
import { useEffect, useEffectEvent, useState } from "react";
import { PollarProvider, usePollar } from "@pollar/react";
import type { PollarClientConfig } from "@pollar/core";
import { Check, Copy, Loader2, Lock, LogOut, Mail, Plus, RefreshCw, Wallet } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LogoGlyph } from "@/components/brand";
import { EASE, Guilloche } from "@/components/motion";
import { shortAddr } from "@/lib/verityx";

const API_KEY = process.env.NEXT_PUBLIC_POLLAR_API_KEY ?? "";
// Module scope: PollarProvider locks the client at first render.
const clientConfig: PollarClientConfig = { apiKey: API_KEY };

export const pollarConfigured = () => API_KEY.length > 0;

export function PollarShell({ children }: { children: React.ReactNode }) {
  // Children use usePollar(), which throws outside the provider — never render them unconfigured.
  if (!pollarConfigured()) {
    return (
      <div className="flex gap-3 rounded-2xl border border-seal/25 bg-seal/[0.06] p-4 text-sm text-ink">
        <Lock className="mt-0.5 size-4 shrink-0 text-seal" />
        <span>
          Login and payments are unavailable: Pollar is not configured{" "}
          <span className="font-mono text-xs">(NEXT_PUBLIC_POLLAR_API_KEY)</span>.
        </span>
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
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

const gateCard = "paper-card relative flex flex-col gap-5 overflow-hidden p-6";
const enter = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, ease: EASE } };

/** Presentational login card (exported for UI previews). */
export function LoginCard({
  title,
  subtitle,
  onGoogle,
  onEmail,
}: {
  title: string;
  subtitle?: string;
  onGoogle: () => void;
  onEmail: () => void;
}) {
  return (
    <motion.div className={gateCard} {...enter}>
      <div className="flex flex-col gap-1.5">
        <p className="font-display text-[2rem] leading-none text-ink">{title}</p>
        {subtitle && <p className="text-[15px] text-pretty text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex flex-col gap-2.5">
        <Button size="lg" variant="outline" className="press h-13 gap-3 rounded-2xl text-base font-semibold" onClick={onGoogle}>
          <GoogleIcon /> Continue with Google
        </Button>
        <Button size="lg" variant="outline" className="press h-13 gap-3 rounded-2xl text-base font-semibold" onClick={onEmail}>
          <Mail className="size-5 text-muted-foreground" /> Continue with email
        </Button>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <Lock className="size-3.5" /> No app to install, no password to remember.
      </p>
    </motion.div>
  );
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
      <LoginCard
        title={title}
        subtitle={subtitle}
        onGoogle={() => pollar.login({ provider: "google" })}
        onEmail={() => pollar.openLoginModal()}
      />
    );
  }

  if (!wallet) {
    return (
      <motion.div className={gateCard} {...enter}>
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-ink text-lime">
            <Wallet className="size-5" />
          </span>
          <div>
            <p className="font-semibold text-ink">Setting up your account…</p>
            <p className="text-sm text-muted-foreground">One last step to get your secure account ready.</p>
          </div>
        </div>
        <Button
          size="lg"
          className="press h-13 rounded-2xl text-base font-semibold"
          onClick={() => void pollar.createWallet().catch(() => {})}
        >
          Create my wallet
        </Button>
      </motion.div>
    );
  }

  if (!address) {
    return (
      <div className={`${gateCard} flex-row items-center text-sm`}>
        <Loader2 className="size-5 animate-spin text-brand" />
        <span>Preparing your wallet ({provisioning?.toLowerCase()})…</span>
        <span aria-hidden className="animate-shimmer absolute inset-0" />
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

/** Presentational account "card" (exported for UI previews). */
export function AccountCardView({
  email,
  address,
  balance,
  balanceLoading,
  copied,
  onRefresh,
  onCopy,
  onAddFunds,
  onLogout,
  compact = false,
}: {
  compact?: boolean;
  email?: string | null;
  address: string;
  balance: string;
  balanceLoading: boolean;
  copied: boolean;
  onRefresh: () => void;
  onCopy: () => void;
  onAddFunds: () => void;
  onLogout: () => void;
}) {
  const initial = (email?.[0] ?? "•").toUpperCase();
  if (compact) {
    return (
      <motion.div className="paper-card flex flex-col gap-3 p-3.5" {...enter}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-lime">
            {initial}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-ink" title={address}>
              {email ?? shortAddr(address)}
            </span>
            <span className="text-[13px] text-muted-foreground">
              Balance <span className="font-mono font-semibold text-ink tabular-nums">{balance}</span>
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-10 text-muted-foreground"
            aria-label="Refresh balance"
            title="Refresh balance"
            onClick={onRefresh}
          >
            <RefreshCw className={`size-4 ${balanceLoading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-10 text-muted-foreground"
            aria-label="Log out"
            title="Log out"
            onClick={onLogout}
          >
            <LogOut className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="press h-10 rounded-xl" onClick={onCopy}>
            {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy address"}
          </Button>
          <Button className="press cta-lime h-10 rounded-xl bg-lime font-semibold text-ink hover:bg-lime" onClick={onAddFunds}>
            <Plus className="size-4" /> Add funds
          </Button>
        </div>
      </motion.div>
    );
  }
  return (
    <motion.div
      className="surface-ink relative isolate flex flex-col gap-5 overflow-hidden rounded-[1.75rem] p-5 shadow-xl shadow-ink/20"
      initial={{ opacity: 0, y: 14, rotateX: 8 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.7, ease: EASE }}
      style={{ transformPerspective: 900 }}
    >
      <Guilloche className="pointer-events-none absolute -right-20 -bottom-24 -z-10 size-64 text-paper/[0.13]" />
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lime text-sm font-bold text-ink">{initial}</span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{email ?? "Your account"}</span>
          <span className="font-mono text-[11px] tracking-wide text-paper/55" title={address}>
            {shortAddr(address)}
          </span>
        </div>
        <LogoGlyph className="h-4 w-auto text-paper/35" />
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-10 text-paper/60 hover:bg-paper/10 hover:text-paper"
          aria-label="Log out"
          title="Log out"
          onClick={onLogout}
        >
          <LogOut className="size-4" />
        </Button>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[10.5px] tracking-[0.16em] text-paper/55 uppercase">USDC balance</span>
          <span className="font-display text-[2.6rem] leading-none tabular-nums">{balance}</span>
        </div>
        <Button
          variant="ghost"
          size="icon-lg"
          className="size-10 text-paper/60 hover:bg-paper/10 hover:text-paper"
          aria-label="Refresh balance"
          title="Refresh balance"
          onClick={onRefresh}
        >
          <RefreshCw className={`size-4 ${balanceLoading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="ghost"
          className="press h-11 rounded-xl bg-paper/10 text-paper ring-1 ring-paper/15 hover:bg-paper/15 hover:text-paper"
          onClick={onCopy}
        >
          {copied ? <Check className="size-4 text-lime" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy address"}
        </Button>
        <Button className="press cta-lime h-11 rounded-xl bg-lime font-semibold text-ink hover:bg-lime" onClick={onAddFunds}>
          <Plus className="size-4" /> Add funds
        </Button>
      </div>
    </motion.div>
  );
}

export function AccountChip({ compact = false }: { compact?: boolean }) {
  const { pollar, address } = useSolanaAccount();
  const balance = useUsdcBalance();
  const [copied, setCopied] = useState(false);
  if (!pollar.isAuthenticated || !address) return null;
  const email = pollar.getClient().getUserProfile()?.mail;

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
    <AccountCardView
      email={email}
      address={address}
      balance={balance.value}
      balanceLoading={balance.loading}
      copied={copied}
      onRefresh={balance.refresh}
      onCopy={copyAddress}
      onAddFunds={() => pollar.openReceiveModal()}
      onLogout={() => pollar.logout()}
      compact={compact}
    />
  );
}
