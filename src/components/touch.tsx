"use client";
import { useEffect, useRef } from "react";
import type { LibraryEvent } from "@/lib/types";
import { shortUrl, signUpUrl } from "@/lib/format";
import { Qr } from "./Qr";

/*
 * The sign on a touchscreen (TOUCH=1). Nothing here is drawn unless the setting is on, so a sign on an ordinary
 * display is exactly as before.
 *
 *   RowTap       a clear button over a row: a tap features that event, by the same path as a pick from a phone
 *   SignUpTap    a clear button over the featured event's QR code and "Sign up" label: a tap opens the sheet
 *   SignUpSheet  a large QR code and address for finishing the sign-up on the learner's own phone
 *
 * The sheet does not open LibCal on the sign. Registration asks for a name and a TMU email address, and a form
 * filled in on a shared public screen could be left with them showing, or remembered by the browser for the next
 * person. LibCal also refuses to be shown inside another site's page (X-Frame-Options: deny). See
 * docs/decisions/2026-12-04-touch-and-direct-sign-up.md.
 *
 * Every size is in design pixels, as everywhere on the sign. A row is at least 96 design pixels high (acid-rave's
 * portrait rows), 96 CSS pixels on a 1080 x 1920 display, well over the 44 a finger needs.
 */

/** The focus ring for the clear buttons: drawn only for keyboard focus, never for a tap. */
const FOCUS = "focus-visible:outline-solid focus-visible:outline-[length:calc(var(--u)*6)] focus-visible:-outline-offset-[calc(var(--u)*6)] focus-visible:outline-ink";

/** A clear button over the whole of a row (its li is position: relative). The row's own text says what it is. */
export const RowTap = ({ event: e, active, onPick }: { event: LibraryEvent; active: boolean; onPick: (id: string) => void }) => (
  <button
    type="button"
    data-row-tap={e.id}
    aria-label={active ? `${e.title}, on the screen now` : `Show ${e.title} on the screen`}
    onClick={() => onPick(e.id)}
    className={`absolute inset-0 z-10 block cursor-pointer rounded-row ${FOCUS}`}
  />
);

/** A clear button over the featured event's QR code and its "Sign up" or "Details" label (its parent is positioned). */
export const SignUpTap = ({ event: e, onOpen }: { event: LibraryEvent; onOpen: () => void }) => (
  <button
    type="button"
    data-signup-tap
    aria-haspopup="dialog"
    aria-label={e.registration ? `Sign up for ${e.title}` : `Details of ${e.title}`}
    onClick={onOpen}
    className={`absolute inset-0 z-10 block cursor-pointer ${FOCUS}`}
  />
);

/** How long the sheet stays open with nobody touching it; it then closes by itself, leaving the sign as it was. */
const SHEET_IDLE_MS = 60_000;

/**
 * The sign-up sheet: the event's title, a large QR code that opens its LibCal registration on the learner's own
 * phone, the address in print and "Done". It is a modal dialog: focus moves to "Done", Escape or a tap outside the
 * panel closes it, and it closes by itself after a minute with no touch. It holds nothing a learner typed, because
 * nothing is typed here.
 */
export const SignUpSheet = ({ event: e, onClose }: { event: LibraryEvent; onClose: () => void }) => {
  const done = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  /** Start the idle timer again: any touch on the sheet keeps it open for another minute. */
  const keep = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onCloseRef.current(), SHEET_IDLE_MS);
  };

  useEffect(() => {
    done.current?.focus();
    keep();
    const onKey = (k: KeyboardEvent) => {
      if (k.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("keydown", onKey);
    };
    // set up once when the sheet opens; keep only touches refs
  }, []);

  const heading = e.registration ? "Sign up on your phone" : "See the details on your phone";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signup-heading"
      data-signup-sheet={e.id}
      data-signup-url={signUpUrl(e)}
      onPointerDown={keep}
      onClick={(c) => c.target === c.currentTarget && onClose()}
      className="absolute inset-0 z-40 flex animate-fade-in items-center justify-center bg-scrim p-56 motion-calm:animate-none"
    >
      {/* one column: in landscape the display is short, so the code is smaller and the panel wider */}
      <div className="flex w-900 max-w-full flex-col items-center gap-28 rounded-panel bd-4 border-rule bg-surface p-56 text-center text-ink shadow-panel landscape:w-1200 landscape:gap-18 landscape:p-40 acid:border-ink-hot">
        <h2 id="signup-heading" className="fs-60 font-bold leading-tight landscape:fs-50 acid:font-heading acid:font-extrabold acid:text-ink-hot">
          {heading}
        </h2>
        <p className="line-clamp-2 fs-38 font-bold leading-tight landscape:fs-32">{e.title}</p>
        <Qr
          value={signUpUrl(e)}
          label={`QR code to ${e.registration ? "sign up for" : "see the details of"} ${e.title} on your phone`}
          className="size-560 overflow-hidden rounded-qr bd-6 border-qr-frame landscape:size-430"
        />
        <p className="fs-28 leading-snug landscape:fs-24">
          Scan the code with your phone&apos;s camera. {e.registration ? "Signing up asks for your name and TMU email, so it happens on your own phone, not on this shared screen." : "The event page opens on your own phone."}
        </p>
        <p className="w-full truncate rounded-control bg-url px-24 py-8 fs-30 font-bold text-url-ink landscape:fs-26">{shortUrl(e.url)}</p>
        <button ref={done} type="button" onClick={onClose} className={`min-h-112 w-full cursor-pointer rounded-control bg-primary fs-40 font-bold text-primary-ink landscape:min-h-88 landscape:fs-34 ${FOCUS}`}>
          Done
        </button>
      </div>
    </div>
  );
};
