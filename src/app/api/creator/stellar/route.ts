import { NextResponse } from "next/server";

import { rejectCrossSite } from "@/lib/http";
import { requireUser, Unauthorized } from "@/lib/session";
import { setStellarAddress, StellarAddressError } from "@/lib/stellarAddress";

export async function POST(req: Request) {
  const blocked = rejectCrossSite(req);
  if (blocked) return blocked;
  try {
    const user = await requireUser();
    const b = await req.json().catch(() => null);
    if (typeof b?.address !== "string") return NextResponse.json({ error: "Send an address." }, { status: 400 });
    return NextResponse.json({ ok: true, address: await setStellarAddress(user.id, b.address) });
  } catch (e) {
    if (e instanceof Unauthorized) return NextResponse.json({ error: e.message }, { status: 401 });
    if (e instanceof StellarAddressError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
