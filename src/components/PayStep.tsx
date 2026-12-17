"use client";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import dynamic from "next/dynamic";

import type { StellarPay as SPay } from "@/lib/stellar";
import type { WalletPay as Pay } from "@/lib/walletPay";

// Wallet libraries load only when a supporter reaches the pay step.
const StellarPay = dynamic(() => import("./StellarPay").then((m) => m.StellarPay), { ssr: false, loading: () => <p className="text-sm text-muted">Loading Stellar…</p> });
const WalletPay = dynamic(() => import("./WalletPay").then((m) => m.WalletPay), { ssr: false, loading: () => <p className="text-sm text-muted">Loading wallets…</p> });

/** A checkout response the supporter can pay on this page. */
export type Payable = { ref: string; url: string; wallet?: Pay | null; stellar?: SPay | null };

/** The pay step shared by treats, goals and group support: Stellar first, BNB when Roqqu offers it. */
export function PayStep({ pay, thanksUrl, onBack }: { pay: Payable; thanksUrl: string; onBack: () => void }) {
  const [rail, setRail] = useState<"stellar" | "bsc">(pay.stellar ? "stellar" : "bsc");
  return (
    <section aria-label="Pay" className="rounded-[18px] border border-line bg-canvas p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight">Pay with your wallet</h2>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs text-muted underline hover:text-fg"><ArrowLeft size={12} aria-hidden />Change order</button>
      </div>
      {pay.stellar && pay.wallet && (
        <div className="mb-3 flex overflow-hidden rounded-xl border border-line bg-surface text-[13px] font-bold" role="group" aria-label="Network">
          {(["stellar", "bsc"] as const).map((k) => <button key={k} type="button" aria-pressed={rail === k} onClick={() => setRail(k)} className={`flex-1 px-3 py-1.5 ${rail === k ? "bg-fg text-canvas" : "text-muted hover:text-fg"}`}>{k === "stellar" ? "Stellar USDC" : "BNB USDT"}</button>)}
        </div>
      )}
      {pay.stellar && (rail === "stellar" || !pay.wallet)
        ? <StellarPay pay={pay.stellar} payRef={pay.ref} thanksUrl={thanksUrl} />
        : pay.wallet && <WalletPay pay={pay.wallet} payRef={pay.ref} roqquUrl={pay.url} thanksUrl={thanksUrl} />}
    </section>
  );
}
