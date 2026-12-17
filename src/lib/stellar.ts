import { handleRasEvent } from "./payments";
import { db } from "./db";
import { fromMicro, toMicro } from "./money";
import { getStellarAddress } from "./stellarAddress";

/** What the browser needs to pay a payment's USDC amount on Stellar. */
export type StellarPay = {
  address: string; memo: string; amount: string; code: "USDC"; issuer: string;
  network: "testnet" | "mainnet"; horizon: string; passphrase: string; explorer: string;
  /** Set when the creator has a Stellar address: Freighter pays them directly through the tips contract. */
  contract?: { id: string; creator: string; rpc: string };
};

const NETS = {
  testnet: {
    issuer: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5", horizon: "https://horizon-testnet.stellar.org",
    rpc: "https://soroban-testnet.stellar.org",
    passphrase: "Test SDF Network ; September 2015", explorer: "https://stellar.expert/explorer/testnet/tx/",
  },
  mainnet: {
    issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN", horizon: "https://horizon.stellar.org",
    rpc: "https://mainnet.sorobanrpc.com",
    passphrase: "Public Global Stellar Network ; September 2015", explorer: "https://stellar.expert/explorer/public/tx/",
  },
} as const;

const isKey = (a: string | undefined) => !!a && /^G[A-Z2-7]{55}$/.test(a);

/** Null unless STELLAR_RECEIVER (the platform's Stellar account, with a USDC trustline) is set. Testnet by default. */
export function stellarPay(ref: string, usdt: string, creator?: string | null): StellarPay | null {
  const address = process.env.STELLAR_RECEIVER?.trim();
  if (!isKey(address)) return null;
  const network = process.env.STELLAR_NETWORK === "mainnet" ? "mainnet" : "testnet";
  const n = NETS[network];
  // 1 USDC = 1 USDT in the ledger. Stellar amounts have 7 places; our quote has 6.
  const id = process.env.STELLAR_CONTRACT_ID?.trim();
  const contract = id && isKey(creator ?? undefined) ? { id, creator: creator!, rpc: process.env.STELLAR_RPC_URL || n.rpc } : undefined;
  return { address: address!, memo: ref, amount: usdt, code: "USDC", issuer: n.issuer, network, horizon: n.horizon, passphrase: n.passphrase, explorer: n.explorer, contract };
}

type Tx = { successful?: boolean; memo_type?: string; memo?: string };
type Op = { type?: string; to?: string; asset_code?: string; asset_issuer?: string; amount?: string };

/** The USDC amount this transaction paid to `s.address` with the right memo, or null if it doesn't qualify. */
export function matchStellar(tx: Tx, ops: Op[], s: StellarPay): string | null {
  if (!tx.successful || tx.memo_type !== "text" || tx.memo !== s.memo) return null;
  let sum = 0n;
  for (const o of ops) {
    if (o.type === "payment" && o.to === s.address && o.asset_code === "USDC" && o.asset_issuer === s.issuer && o.amount) sum += toMicro(o.amount);
  }
  return sum > 0n ? fromMicro(sum) : null;
}

export class StellarError extends Error {}

/** Checks a Stellar tx on Horizon and, if it paid this payment in full, credits it through the same path as a Roqqu webhook. */
export async function confirmStellar(ref: string, hash: string): Promise<void> {
  if (!/^[0-9a-f]{64}$/i.test(hash)) throw new StellarError("That doesn't look like a Stellar transaction hash.");
  const [p] = await db()`select amount_usdt, status from payments where ref = ${ref}`;
  if (!p) throw new StellarError("Unknown payment.");
  if (p.status === "successful") return;
  const s = stellarPay(ref, String(p.amount_usdt));
  if (!s) throw new StellarError("Stellar payments are not enabled.");
  const get = async <T>(path: string): Promise<T | null> => {
    const r = await fetch(`${s.horizon}${path}`, { cache: "no-store" }).catch(() => null);
    if (!r) throw new StellarError("Couldn't reach the Stellar network. Try again.");
    return r.ok ? ((await r.json()) as T) : null;
  };
  const tx = await get<Tx>(`/transactions/${hash}`);
  if (!tx) throw new StellarError("The network hasn't seen that transaction yet. Wait a few seconds and try again.");
  const ops = (await get<{ _embedded: { records: Op[] } }>(`/transactions/${hash}/operations?limit=200`))?._embedded.records ?? [];
  const got = matchStellar(tx, ops, s);
  if (!got) throw new StellarError("That transaction didn't pay this order (wrong memo, asset or address).");
  if (toMicro(got) < toMicro(s.amount)) throw new StellarError(`That transaction paid ${got} USDC; ${s.amount} is needed.`);
  await handleRasEvent({
    event_id: `stellar_${hash.toLowerCase()}`, event_type: "payment_link_completed",
    meta_data: { payment_reference: ref, amount_received: got },
  });
}

/** Credits a payment made through the tips contract: asks the contract how much reached this creator under this order. */
export async function confirmContract(ref: string): Promise<void> {
  const [p] = await db()`select creator_id, amount_usdt, status from payments where ref = ${ref}`;
  if (!p) throw new StellarError("Unknown payment.");
  if (p.status === "successful") return;
  const s = p.creator_id ? stellarPay(ref, String(p.amount_usdt), await getStellarAddress(p.creator_id)) : null;
  if (!s?.contract) throw new StellarError("Direct Stellar payments are not enabled for this order.");
  let stroops: bigint;
  try { stroops = await contractPaid(s.contract, s.passphrase, ref); } catch { throw new StellarError("Couldn't reach the Stellar network. Try again."); }
  const got = fromMicro(stroops / 10n);
  if (toMicro(got) < toMicro(s.amount)) throw new StellarError(stroops ? `The contract received ${got} USDC; ${s.amount} is needed.` : "The network hasn't seen that payment yet. Wait a few seconds and try again.");
  await handleRasEvent({
    event_id: `soroban_${ref}`, event_type: "payment_link_completed",
    meta_data: { payment_reference: ref, amount_received: got },
  }, { paidDirect: true });
}

async function contractPaid(c: NonNullable<StellarPay["contract"]>, passphrase: string, ref: string): Promise<bigint> {
  const sdk = await import("@stellar/stellar-sdk");
  // A read-only simulation: the source account is never signed for or charged.
  const source = new sdk.Account(sdk.Keypair.random().publicKey(), "0");
  const tx = new sdk.TransactionBuilder(source, { fee: sdk.BASE_FEE, networkPassphrase: passphrase })
    .addOperation(new sdk.Contract(c.id).call("paid", new sdk.Address(c.creator).toScVal(), sdk.nativeToScVal(ref, { type: "string" })))
    .setTimeout(30).build();
  const sim = await new sdk.rpc.Server(c.rpc).simulateTransaction(tx);
  if (!sdk.rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error("simulation failed");
  return BigInt(sdk.scValToNative(sim.result.retval));
}
