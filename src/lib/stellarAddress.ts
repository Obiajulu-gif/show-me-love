import { db } from "./db";

/** Safe to show to the creator. */
export class StellarAddressError extends Error {}

// ponytail: adds the column on first use so existing databases need no manual migration; fold into a migration runner if one appears.
let ready: Promise<unknown> | null = null;
const column = () => (ready ??= db()`alter table creators add column if not exists stellar_address text`.catch((e) => { ready = null; throw e; }));

export async function getStellarAddress(userId: string): Promise<string | null> {
  await column();
  const [r] = await db()`select stellar_address from creators where user_id = ${userId}`;
  return r?.stellar_address ?? null;
}

/** Saves (or, when empty, clears) the creator's Stellar account. It must be able to receive USDC, or tips to it would fail. */
export async function setStellarAddress(userId: string, raw: string): Promise<string | null> {
  const address = raw.trim();
  if (address) {
    const { StrKey } = await import("@stellar/stellar-sdk");
    if (!StrKey.isValidEd25519PublicKey(address)) throw new StellarAddressError("That isn't a Stellar address. It starts with G.");
    const mainnet = process.env.STELLAR_NETWORK === "mainnet";
    const r = await fetch(`https://horizon${mainnet ? "" : "-testnet"}.stellar.org/accounts/${address}`, { cache: "no-store" }).catch(() => null);
    if (!r) throw new StellarAddressError("Couldn't reach the Stellar network. Try again.");
    const account = r.ok ? ((await r.json()) as { balances?: { asset_code?: string }[] }) : null;
    if (!account?.balances?.some((b) => b.asset_code === "USDC")) throw new StellarAddressError("That account needs to exist and have a USDC trustline first.");
  }
  await column();
  await db()`update creators set stellar_address = ${address || null} where user_id = ${userId}`;
  return address || null;
}
