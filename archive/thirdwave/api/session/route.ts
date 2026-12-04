import { NextResponse } from "next/server";
import { ensureBoardShow } from "@/lib/tw/session";

export const dynamic = "force-dynamic";

/** Called by the screen before each connection attempt to the relay. */
export const GET = async () => {
  try {
    return NextResponse.json(await ensureBoardShow(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
};
