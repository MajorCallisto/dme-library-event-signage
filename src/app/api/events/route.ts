import { NextResponse } from "next/server";
import { getEvents } from "@/lib/events";

// Rendered on every request. A route's `revalidate` must be a literal number that Next.js reads when it
// builds, so it cannot follow the EVENTS_REFRESH_SECONDS setting. getEvents remembers the list for that
// many seconds in memory instead, so repeated requests here do not call LibCal again.
export const dynamic = "force-dynamic";

export const GET = async () => NextResponse.json(await getEvents(), { headers: { "Cache-Control": "no-store" } });
