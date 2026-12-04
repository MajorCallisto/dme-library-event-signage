import type { ReactNode } from "react";
import type { LibraryEvent } from "@/lib/types";
import { eventParts, seatsText, shortUrl, signUpUrl, timeRange } from "@/lib/format";
import { LiveBadge } from "@/components/LiveBadge";
import { RingMark } from "@/components/Credit";

/*
 * The phone page's pieces, drawn in the active theme as a phone-sized sibling of the sign: the same role tokens,
 * fonts and structural variants (puncher:, library:, acid:), at the phone's own scale (Tailwind's rem steps, not
 * design pixels). The theme's radii and shadows are halved here ([--dp:0.5px] on the page), so a rounded panel on
 * the sign is a rounded card of the same proportions on a phone.
 *
 * Decorative grounds are the calm, still versions (theme-backdrop-calm): the library poster without the pale
 * highlights that would sit behind text, and acid-rave's blobs standing still. The acid-rave animated background is
 * not loaded on a phone: three large blurred layers moving all the time cost battery and scrolling smoothness on a
 * phone and add motion to a page people read, for no gain in a list they scroll.
 */

/** Buttons that are not the main action: the filters, Previous and Next. Pressed state is shown by colour and by aria-pressed. */
export const OUTLINE =
  "min-h-11 rounded-control border-4 border-ink px-2 py-2 text-base font-bold puncher:border-0 puncher:shadow-panel library:border-2 acid:border-ink-hot acid:font-display acid:text-xs acid:font-normal acid:uppercase";
export const PRESSED = "bg-inverse text-inverse-ink acid:bg-accent acid:text-accent-ink";
export const UNPRESSED = "puncher:bg-panel";

/** The page itself: a column no wider than a phone, over the theme's calm ground. */
export const PhonePage = ({ children }: { children: ReactNode }) => (
  <main className="relative isolate mx-auto flex min-h-dvh max-w-xl flex-col bg-surface text-ink [--dp:0.5px]">
    {/* held still behind the page as it scrolls; nothing in tmu-libraries */}
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      <div className="theme-backdrop theme-backdrop-calm" />
    </div>
    {children}
  </main>
);

/**
 * The top of the page, as on the sign: the TMU Libraries lock-up in tmu-libraries and library (on a white band in
 * library), the DME Lab's mark and name in dme-puncher and acid-rave, acid-rave under its lime ticker. The guest
 * label sits on the right once joined.
 */
export const PhoneHeader = ({ label }: { label: string | null }) => (
  <>
    <div aria-hidden="true" className="hidden h-8 overflow-hidden bg-accent text-accent-ink acid:block">
      <div className="flex w-max animate-marquee whitespace-nowrap font-display text-sm leading-8 uppercase motion-calm:animate-none">
        {[0, 1].map((half) => (
          <span key={half} className="block">
            {Array.from({ length: 4 }, () => "Workshops and events ✺ DME Lab ✺ ").join("")}
          </span>
        ))}
      </div>
    </div>
    <header className="flex items-center justify-between gap-3 border-b-4 border-rule bg-header px-5 py-3 text-header-ink puncher:border-b-2 puncher:pt-5 library:border-b-0 acid:border-b-0 acid:pt-4">
      {/* the official lock-up, in full colour on white */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/tmu-libraries.png" alt="Toronto Metropolitan University Libraries" className="h-16 w-auto puncher:hidden acid:hidden" />
      <div className="hidden items-center gap-3 puncher:flex acid:flex">
        <RingMark version="lab" className="size-10" />
        <div>
          <p className="text-lg font-bold leading-tight acid:font-heading acid:text-xl acid:font-extrabold acid:leading-none">DME Lab</p>
          <p className="text-xs text-ink-muted">Digital Media Experience · TMU Libraries</p>
        </div>
      </div>
      {label && <span className="shrink-0 rounded-control bg-inverse px-3 py-1 text-base font-bold text-inverse-ink acid:font-display acid:text-sm acid:font-normal">{label}</span>}
    </header>
  </>
);

/**
 * "Workshops and events" in the theme's headline style: bold in tmu-libraries and dme-puncher, the library poster's
 * light italic "Workshops and" over a bold "events", acid-rave's display face in lime. `lead` is said before it to
 * screen readers only ("You are connected." once joined).
 */
export const Headline = ({ lead = "", text = "Workshops and events" }: { lead?: string; text?: string }) => {
  const split = text === "Workshops and events";
  return (
    <span className="block">
      {lead && <span className="sr-only">{lead} </span>}
      {split ? (
        <>
          <span className="library:block library:font-soft library:text-2xl library:font-light library:italic library:tracking-tight">Workshops and</span>{" "}
          <span className="library:block library:text-5xl library:leading-none library:tracking-tight">events</span>
        </>
      ) : (
        text
      )}
    </span>
  );
};
export const HEADLINE = "text-3xl font-bold leading-tight puncher:tracking-tight acid:font-display acid:text-2xl acid:font-normal acid:uppercase acid:text-ink-hot";

/** A date block at phone size: weekday, day and month stacked, the day in the theme's display face. */
const PhoneDate = ({ iso, on, large = false }: { iso: string; on: boolean; large?: boolean }) => {
  const p = eventParts(iso);
  return (
    <span
      className={`flex shrink-0 flex-col items-center justify-center rounded-tile font-bold leading-none ${large ? "size-20 text-sm" : "size-14 text-xs"} ${
        on ? "bg-date text-date-ink" : "bg-date-muted text-date-muted-ink shadow-[inset_0_0_0_1px_var(--color-date-muted-rule)]"
      } acid:bg-transparent acid:text-inherit acid:shadow-none`}
    >
      <span className="sr-only">{`${p.weekday}, ${p.month} ${p.day}`}</span>
      <span aria-hidden="true">{p.weekdayShort}</span>
      <span aria-hidden="true" className={`font-display leading-none tabular-nums editorial:font-black acid:font-numeral acid:font-normal ${large ? "text-4xl" : "text-2xl"}`}>
        {p.day}
      </span>
      <span aria-hidden="true">{p.monthShort}</span>
    </span>
  );
};

/** acid-rave colours each row by its place in the list, as on the sign: lime, pink, cyan and violet in turn. */
const TONE = ["acid:bg-tone-0 acid:text-tone-0-ink", "acid:bg-tone-1 acid:text-tone-1-ink", "acid:bg-tone-2 acid:text-tone-2-ink", "acid:bg-tone-3 acid:text-tone-3-ink"] as const;

/**
 * One event in the list, as a button: tapping it features the event on the sign. The event on the screen is marked
 * by colour and by an "On screen" tag, never by colour alone, and carries aria-current.
 */
export const EventItem = ({ event: e, on, live, index, onPick }: { event: LibraryEvent; on: boolean; live: boolean; index: number; onPick: () => void }) => {
  const p = eventParts(e.start);
  return (
    <li className="border-b-2 border-rule-subtle puncher:border-0 acid:border-0">
      <button
        onClick={onPick}
        aria-current={on}
        className={`flex min-h-11 w-full items-center gap-3 rounded-row px-2 py-3.5 text-left puncher:px-3 puncher:shadow-panel acid:px-3 ${TONE[index % 4]} ${index % 2 ? "acid:skew-y-1" : "acid:-skew-y-1"} ${
          on ? "bg-selected acid:ring-4 acid:ring-ink-hot acid:ring-offset-2 acid:ring-offset-surface" : "puncher:bg-panel"
        }`}
      >
        <PhoneDate iso={e.start} on={on} />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold leading-tight puncher:tracking-tight acid:font-heading acid:font-extrabold">{e.title}</span>
          <span className="mt-0.5 block text-sm">
            {on && <span className="mr-2 inline-block rounded-control bg-tag px-1.5 font-bold text-tag-ink acid:bg-inverse acid:text-inverse-ink">On screen</span>}
            {live && <LiveBadge className="mr-2 text-xs" />}
            {p.clock} · {e.online ? "Online" : e.location}
          </span>
        </span>
      </button>
    </li>
  );
};

/**
 * What the sign is showing, with the way to sign up for it. The sign-up button opens LibCal's registration form
 * for the event directly (the event page at its registration section, signUpUrl), in the phone's own browser, so the
 * learner fills it in on their own device. No personal data passes through this application.
 *
 * Later, with LibCal API credentials (see docs/decisions/2026-12-04-touch-and-direct-sign-up.md), an in-page form
 * posting to a server route that calls LibCal's registration endpoint can replace the link here, behind a setting.
 * Until then nothing on this page asks for a name or an email address.
 */
export const OnScreen = ({ event: e, live, onSignUp }: { event: LibraryEvent; live: boolean; onSignUp: () => void }) => {
  const p = eventParts(e.start);
  return (
    <>
      <p className="bg-accent px-4 py-1 text-sm font-bold text-accent-ink puncher:mx-4 puncher:mt-4 puncher:self-start puncher:rounded-control puncher:px-3 library:bg-date library:text-date-ink acid:font-display acid:font-normal acid:uppercase">
        On the screen now
      </p>
      <div className="px-4 py-3 puncher:pt-2">
        <div className="flex items-start gap-3">
          <PhoneDate iso={e.start} on large />
          <h2 className="min-w-0 flex-1 text-2xl font-bold leading-tight puncher:tracking-tight acid:font-heading acid:text-3xl acid:font-extrabold acid:leading-none acid:text-ink-hot acid:[text-shadow:2px_2px_0_var(--color-tone-1),-2px_-1px_0_var(--color-tone-2)]">
            {e.title}
          </h2>
        </div>
        {live && <LiveBadge className="mt-2 text-sm" />}
        <p className="mt-2 text-base leading-snug">
          {p.weekday}, {p.month} {p.day}
          <br />
          <span className="font-bold">{timeRange(e)}</span>
          <br />
          {e.online ? "Online" : e.location} · {seatsText(e)}
        </p>
        {e.description && <p className="mt-2 line-clamp-4 text-base leading-snug text-ink-muted">{e.description}</p>}
        <a
          href={signUpUrl(e)}
          target="_blank"
          rel="noreferrer"
          data-signup-link
          onClick={onSignUp}
          className="mt-3 block rounded-control bg-primary px-4 py-4 text-center text-xl leading-normal font-bold text-primary-ink acid:font-display acid:text-lg acid:font-normal acid:uppercase"
        >
          {e.registration ? "Sign up" : "See details"}
        </a>
        <p className="mt-2 text-sm leading-snug">
          {e.registration ? "Opens the sign-up form on LibCal, which asks for your name and TMU email." : "Opens the event on LibCal."}{" "}
          <span className="wrap-anywhere text-ink-muted">{shortUrl(e.url)}</span>
        </p>
      </div>
    </>
  );
};

/** The frame round "On the screen now", per theme: the sign's card frame, a rounded panel, thin rules or nothing. */
export const ON_SCREEN_FRAME =
  "mx-5 mt-4 flex flex-col overflow-hidden rounded-panel border-4 border-l-12 border-card-rule border-l-featured-edge bg-panel shadow-panel puncher:border-0 puncher:border-l-0 library:border-2 library:border-l-2 acid:border-0 acid:border-l-0";
