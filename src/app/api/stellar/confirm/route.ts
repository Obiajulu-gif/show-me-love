import { NextResponse } from "next/server";

import { clientIp } from "@/lib/http";
import { hit } from "@/lib/ratelimit";
import { confirmContract, confirmStellar, StellarError } from "@/lib/stellar";

/** The supporter's browser reports a Stellar tx hash; the server re-checks it on Horizon before crediting anything. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.ref !== "string" || !/^[A-Z0-9]{20}$/.test(b.ref) || (b.hash !== undefined && typeof b.hash !== "string")) return NextResponse.json({ error: "Send a ref, and a transaction hash unless you paid through the contract." }, { status: 400 });
  if (!(await hit(`stellar:${await clientIp()}`, 30, 600))) return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  try {
    if (b.hash) await confirmStellar(b.ref, b.hash.trim());
    else await confirmContract(b.ref);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof StellarError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
