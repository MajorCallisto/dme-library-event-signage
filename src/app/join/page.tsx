import type { Metadata } from "next";
import { Analytics } from "./Analytics";
import { Controller } from "./Controller";
import { JOIN_CODE } from "@/lib/control";
import { gaSettings } from "@/lib/ga";
import { eventsRefreshSeconds } from "@/lib/settings";

// read the settings below when the page is requested, not when it is built
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "TMU Libraries events: browse on your phone" };

/**
 * The phone controller. The screen's QR code links here with the code filled in. EVENTS_REFRESH_SECONDS: see
 * src/lib/settings.ts. GA_MEASUREMENT_ID and GA_STORE_COOKIES (optional usage statistics): see src/lib/ga.ts.
 */
const JoinPage = async ({ searchParams }: { searchParams: Promise<{ code?: string }> }) => {
  const { code } = await searchParams;
  const ga = gaSettings();
  return (
    <>
      <Controller initialCode={(code ?? JOIN_CODE).toUpperCase().slice(0, 6)} refreshSeconds={eventsRefreshSeconds()} analytics={!!ga} />
      {ga && <Analytics {...ga} />}
    </>
  );
};

export default JoinPage;
