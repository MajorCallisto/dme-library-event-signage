"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DEFAULT_CALENDAR_URL, pageCalendarUrl } from "@/lib/calendar";
import { reloadIfServerAnswers } from "@/lib/net";
import { shortUrl } from "@/lib/format";
import { Qr } from "./Qr";
import { Credit } from "./Credit";
import { FOOTER_PANEL, FOOTER_ROW_THEMES, FOOTER_THEMES, FOOTER_TITLE_THEMES } from "./footer";
import { AcidTicker, HEADER_THEMES, LOCKUP_THEMES, LabLockup } from "./chrome";

const RETRY_SECONDS = 30;

/**
 * What the error pages show. Nobody stands at the sign, and a failure is no concern of the learners
 * walking past, so nothing here mentions it: the sign quietly becomes a poster for the Library's public
 * events calendar, and the phone page offers a link to it. Meanwhile it asks the server every half minute
 * and reloads only once the server answers, so a server or network that is down never leaves the display
 * on the browser's own error page.
 */
export const CalendarScreen = () => {
  const pathname = usePathname();
  const [url, setUrl] = useState(DEFAULT_CALENDAR_URL);

  useEffect(() => {
    setUrl(pageCalendarUrl());
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const attempt = async () => {
      if ((await reloadIfServerAnswers()) || stopped) return;
      timer = setTimeout(attempt, RETRY_SECONDS * 1000);
    };
    timer = setTimeout(attempt, RETRY_SECONDS * 1000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  if (pathname?.startsWith("/join")) {
    return (
      <main data-calendar-url={url} className="mx-auto flex min-h-dvh max-w-xl flex-col bg-surface text-ink">
        <header className="border-b-4 border-rule bg-header px-5 py-3 text-header-ink acid:bg-image-tile">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/tmu-libraries.png" alt="Toronto Metropolitan University Libraries" className="h-16 w-auto" />
        </header>
        <section className="flex flex-1 flex-col gap-5 px-5 py-8">
          <h1 className="text-3xl font-bold leading-tight">Workshops and events</h1>
          <p className="text-lg leading-snug">Browse all upcoming workshops and events and sign up.</p>
          <a href={url} className="block bg-primary px-4 py-4 text-center text-xl leading-normal font-bold text-primary-ink">
            See all workshops and events
          </a>
          <p className="break-all text-sm">{shortUrl(url)}</p>
        </section>
      </main>
    );
  }

  return (
    <main data-calendar-url={url} className="screen fixed inset-0 flex flex-col overflow-hidden bg-surface text-ink">
      {/* the theme's static background, as on the sign */}
      <div aria-hidden="true" className="theme-backdrop" />
      {/* the acid theme's ticker; this page has no animated background */}
      <div className="hidden acid:block">
        <AcidTicker />
      </div>
      <header className={`flex h-190 shrink-0 items-center bg-header px-56 text-header-ink landscape:h-150 ${HEADER_THEMES}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/tmu-libraries.png" alt="Toronto Metropolitan University Libraries" className={`h-150 w-auto landscape:h-118 ${LOCKUP_THEMES}`} />
        {/* the lab's themes' header, as on the sign */}
        <LabLockup />
      </header>
      <div className="flex shrink-0 bd-t-4 border-rule px-56 pb-20 pt-32 puncher:border-transparent landscape:pb-16 landscape:pt-20 puncher:px-64 library:bd-t-5 library:px-80 acid:border-transparent">
        <h1 className="fs-66 font-bold leading-none landscape:fs-54 puncher:fs-74 puncher:tracking-[-0.028em] library:tracking-[-0.025em] acid:font-heading acid:fs-96 acid:font-extrabold acid:tracking-[-0.035em] acid:text-ink-hot acid:landscape:fs-72">
          <span className="library:font-soft library:font-light library:italic">Workshops and</span> events
        </h1>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-48 px-56 landscape:flex-row landscape:gap-96">
        <p className="max-w-800 text-center fs-52 font-bold leading-heading text-balance landscape:max-w-760 landscape:text-left landscape:fs-48">
          Browse all upcoming workshops and events and sign up
        </p>
        {/* the code and the address bar share one width, so their edges line up */}
        <div className="flex w-720 shrink-0 flex-col landscape:w-560">
          <Qr
            value={url}
            label="QR code for the Library's events calendar"
            className="size-720 overflow-hidden bd-4 bd-l-12 border-qr-frame border-l-featured-edge landscape:size-560 editorial:bd-6 editorial:border-l-qr-frame puncher:rounded-t-[calc(var(--u)*40)] acid:bd-6 acid:border-l-qr-frame"
          />
          <p className="truncate bg-url px-20 py-12 text-center fs-28 font-bold text-url-ink landscape:fs-20 puncher:rounded-b-[calc(var(--u)*40)] puncher:bg-date puncher:text-date-ink library:bg-date library:text-date-ink acid:bg-date acid:text-date-ink">
            {shortUrl(url)}
          </p>
        </div>
      </div>
      {/* the same shape as the sign's footer: a content row the height of its QR code, then the credit line */}
      <footer className={`flex shrink-0 flex-col bg-footer px-56 pb-22 pt-28 text-footer-ink landscape:pb-14 landscape:pt-12 editorial:pt-16 ${FOOTER_THEMES}`}>
        <div className={`flex h-180 items-center landscape:h-112 ${FOOTER_ROW_THEMES}`}>
          <p className={`flex-1 fs-44 font-bold landscape:fs-34 ${FOOTER_PANEL} ${FOOTER_TITLE_THEMES}`}>Scan the code with your phone&apos;s camera</p>
        </div>
        <Credit />
      </footer>
    </main>
  );
};
