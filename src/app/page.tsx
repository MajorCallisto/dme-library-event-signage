import { Screen } from "@/components/Screen";
import { getEvents } from "@/lib/events";
import { calendarUrl, eventsRefreshSeconds, numberSetting, publicUrl, themePreview, touchSetting } from "@/lib/settings";
import { pageTheme } from "@/lib/theme";

// read the settings below when the page is requested, not when it is built
export const dynamic = "force-dynamic";

/**
 * The events sign.
 * CAROUSEL_SECONDS: how long each event is featured while nobody is driving (default 20).
 * POLL_IDLE_SECONDS: how often the sign checks for phones while none is connected (default 3).
 * EVENTS_REFRESH_SECONDS, PUBLIC_URL and CALENDAR_URL: see src/lib/settings.ts.
 * IDLE_SECONDS, how long after the last phone input the sign takes over again, is read by the control route.
 * TOUCH: 1 on a touchscreen display (rows can be tapped, the Sign up tile opens a sheet); see src/lib/settings.ts.
 * ?debug=fps shows a frame-rate readout, only while THEME_PREVIEW=1 or in development.
 */
const Page = async ({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) => {
  const { debug } = await searchParams;
  const debugFps = debug === "fps" && (themePreview() || process.env.NODE_ENV !== "production");
  return (
    <Screen
      initial={await getEvents()}
      carouselSeconds={numberSetting(process.env.CAROUSEL_SECONDS, 20, 4, 120)}
      pollIdleSeconds={numberSetting(process.env.POLL_IDLE_SECONDS, 3, 1, 60)}
      refreshSeconds={eventsRefreshSeconds()}
      publicUrl={publicUrl()}
      calendarUrl={calendarUrl()}
      initialTheme={(await pageTheme()).theme}
      debugFps={debugFps}
      touch={touchSetting()}
    />
  );
};

export default Page;
