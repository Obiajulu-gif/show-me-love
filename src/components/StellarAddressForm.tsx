"use client";
import { useState } from "react";

import { Button } from "./ui/Button";
import { Card } from "./ui/Card";

/** Lets a creator receive Stellar tips straight into their own wallet. */
export function StellarAddressForm({ initial }: { initial: string }) {
  const [address, setAddress] = useState(initial);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setNote("");
    const r = await fetch("/api/creator/stellar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    setNote(r?.ok ? (j.address ? "Saved. Freighter tips now go straight to this wallet." : "Removed.") : (j?.error ?? "Couldn't save. Try again."));
    setBusy(false);
  }

  return (
    <Card className="mt-6 max-w-2xl">
      <form onSubmit={save} className="space-y-3">
        <label className="block text-sm font-semibold">Your Stellar wallet for USDC tips
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="G..." spellCheck={false} maxLength={56} className="data mt-1 w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm font-normal" />
        </label>
        <p className="text-sm text-muted">Needs a USDC trustline. Supporters who pay with Freighter send the money to you directly; the platform fee is taken in the same transaction. Leave empty to be paid into your balance instead.</p>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save wallet"}</Button>
        {note && <p role="status" className="text-sm">{note}</p>}
      </form>
    </Card>
  );
}
