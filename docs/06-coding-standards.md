# 06 - Coding Standards

These are the standards for the Library Events Signage code: one Next.js 15 App Router application written in TypeScript, styled with Tailwind CSS 4. An online host is preferred, with a local server as the fallback, and the code is written to run on either: see [Hosting](decisions/2026-12-03-hosting.md). They describe how the code is written today and the rules any change must follow. Where the code does not yet meet a rule, the difference is listed under [Current gaps](#15-current-gaps).

For what the system does and why, see the [executive summary](00-executive-summary.md) and the [system architecture](01-system-architecture.md).

## Guiding principles

1. **Readable first.** Code is read far more often than it is written. Write for the next reader.
2. **Consistent always.** The codebase should look as if one person wrote it.
3. **Simple by default.** Use the least complexity the task needs. This is a small application: no layer, library or abstraction is added until something concrete requires it.
4. **Documented at boundaries.** Every exported function, every route and every decision that is not obvious from the code carries a comment that says why.
5. **Secure from day one.** Security is a constraint on every feature, including on a prototype.
6. **Built to run unattended.** Nobody is standing at the sign. Every failure must end in a sensible display and a recovery that needs no person.

## 1. Language and toolchain

### TypeScript configuration

All source is TypeScript 5 in strict mode. The settings that matter, from `tsconfig.json`:

```jsonc
{
  "compilerOptions": {
    "target": "ES2017",
    "strict": true,
    "noEmit": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "paths": { "@/*": ["./src/*"] }
  }
}
```

- **`strict: true`** turns on the full strict set, including `noImplicitAny`, `strictNullChecks` and `useUnknownInCatchVariables`. This is the floor and is never relaxed, per file or per line.
- **`isolatedModules`** means every file compiles by itself, which the Next.js compiler requires.
- **`resolveJsonModule`** lets the saved events snapshot (`src/data/sample-events.json`) be imported with types.
- **`@/*`** is the only path alias. It points at `src/`.
- `target` affects type checking only. Next.js compiles the code that ships.

Stricter options that are not yet enabled are listed under [Current gaps](#15-current-gaps). When one is enabled, the configuration change and the fixes it surfaces land together.

### Runtime and package manager

| Item | Standard |
|------|----------|
| Runtime | A current Node.js LTS release supported by Next.js 15 and by whichever host or device runs the application. Node.js 20 or later, declared in `package.json` under `engines` |
| Package manager | pnpm. `pnpm-lock.yaml` is committed and changes only together with `package.json` |
| Framework versions | `next`, `react`, `react-dom` and `eslint-config-next` are pinned to exact versions and upgraded together |
| Structure | One application. No workspaces, no shared packages |
| Dependencies | Five at run time: `next`, `react`, `react-dom`, `qrcode` and `server-only`. A new one needs a reason that a few lines of code cannot meet: the Redis store is reached over its REST interface with `fetch`, not through a client library |
| Dependency security | Run `pnpm audit` before a release and when adding a dependency. Apply framework security fixes promptly |
| Scripts | `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm start:host`, `pnpm lint`, `pnpm typecheck`, `pnpm smoke`, `pnpm fonts` |

## 2. Code style and formatting

### Formatting

The code follows one format. It is not open to debate in review.

| Setting | Value |
|---------|-------|
| Indentation | 2 spaces |
| Semicolons | Always |
| Quotes | Double |
| Trailing commas | In every multi-line list |
| Arrow function parameters | Always in parentheses |
| Line endings | LF |
| Numeric literals | Underscore separators from five digits: `60_000`, `12_000` |

Lines are kept readable. A line that carries one Tailwind class list or one guard clause may run long. Logic is never packed onto a long line to save space.

### ESLint

ESLint 9 with a flat configuration (`eslint.config.mjs`) extends two presets: `next/core-web-vitals` and `next/typescript`. `pnpm lint` must finish with no errors and no warnings.

| Rule | Level | Why |
|------|-------|-----|
| `@typescript-eslint/no-explicit-any` | error | `any` silences the type checker. Use `unknown` and narrow. See [No `any` policy](#no-any-policy) |
| `@typescript-eslint/no-unused-vars` | warn | Dead code is removed, not left behind |
| `react-hooks/rules-of-hooks` | error | Hooks are called unconditionally at the top of a component |
| `react-hooks/exhaustive-deps` | warn | A warning, so that leaving a dependency out is a conscious decision. See [Effects](#effects-intentional-dependencies) |
| `jsx-a11y/alt-text` and the ARIA rules | warn | Every image has alternative text and ARIA attributes are valid |
| `@next/next/*` | mixed | Image, script, font and link behaviour |

Ignored paths: `node_modules/`, `.next/`, `.next-verify/` (a test build, see [Quality gates](#quality-gates)), `out/`, `build/`, `next-env.d.ts` and `archive/`.

**Disabling a rule.** A rule is disabled for one line only, with `eslint-disable-next-line`, the rule's name and a comment that gives the reason. File-wide and blanket disables are not allowed. The one standing case is `@next/next/no-img-element`: the official logo and LibCal's event images are plain `<img>` elements because the logo must not be re-encoded and the hosts of event images vary.

Several rules in this document are held by convention and review because no lint rule enforces them yet. They are marked as such under [Current gaps](#15-current-gaps).

### Import ordering

Imports appear in three groups, in this order:

```typescript
// 1. Framework, Node built-ins and external packages
import { NextResponse } from "next/server";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

// 2. The project alias
import { getEvents } from "@/lib/events";
import { FILTERS, JOIN_CODE, type ControlState } from "@/lib/control";

// 3. Relative imports (same folder only)
import { Qr } from "./Qr";
```

- Node built-ins use the `node:` prefix.
- Types are imported with `import type`, or with an inline `type` modifier when the same statement imports values.
- Relative imports reach siblings only. Anything further away uses `@/`.
- `"use client"` is the first line of a client component. `import "server-only"` is the first import of a module that must never reach the browser (`src/lib/events.ts`, `src/lib/settings.ts`, `src/lib/store.ts`).

### Functional programming: no classes

This is a functional codebase. There are no classes: not for components, services, stores or errors. Use plain objects, closures and small pure functions.

**Why:**

- One style means a reader knows what any file looks like before opening it.
- Plain objects compose and test without `this` or binding.
- Classes invite inheritance, which this project has no use for.

When state and behaviour belong together, define an interface and provide plain objects that satisfy it. The phone control store has three implementations chosen once at start-up:

```typescript
export interface Store {
  kind: "redis" | "memory" | "missing";
  read(key: string): Promise<Record<string, string>>;
  write(key: string, set: Record<string, string>, del?: string[]): Promise<{ hash: Record<string, string>; added: number }>;
  hit(key: string, windowSeconds: number): Promise<number>;
}

export const store: Store =
  MODE === "memory" ? memory : configured ? redis : MODE === "redis" || SERVERLESS ? missing : memory;
```

Errors are plain `Error` objects with a clear message. No `Error` subclasses are defined. See [Error handling](#5-error-handling).

### Arrow functions over function declarations

Every function, component and route handler is a `const` arrow function. The `function` keyword is not used.

```typescript
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const GET = async () => NextResponse.json(await getEvents());
```

Arrow functions are not hoisted, so a file reads top to bottom: constants, helpers, then the thing the file exports.

### Naming conventions

| Element | Convention | Example |
|---------|-----------|---------|
| Variables, functions | camelCase | `focusIndex`, `refreshEvents`, `torontoIso` |
| Types, interfaces | PascalCase | `LibraryEvent`, `ControlState`, `EventFilter` |
| React components | PascalCase | `Screen`, `Featured`, `DateBlock` |
| Module constants | UPPER_SNAKE_CASE with the unit in the name | `FETCH_TIMEOUT_MS`, `RETRY_SECONDS`, `MAX_GUESTS` |
| Files: React components | PascalCase `.tsx` | `Screen.tsx`, `Qr.tsx`, `Controller.tsx` |
| Files: other modules | Lower case, one word where possible, otherwise kebab-case | `format.ts`, `control.ts`, `sample-events.json` |
| Files: Next.js conventions | The name Next.js requires | `page.tsx`, `layout.tsx`, `route.ts`, `error.tsx` |
| Environment variables | UPPER_SNAKE_CASE | `CAROUSEL_SECONDS`, `NEXT_PUBLIC_JOIN_CODE` |
| Values sent over the API | Lower case with underscores | `"in_person"`, `"join"` |
| Theme tokens and custom utilities | kebab-case | `tmu-blue`, `grey-light`, `fs-52`, `bd-t-4` |
| Hook attributes for measurement and tests | `data-*` in kebab-case | `data-featured`, `data-row`, `data-line` |

**Naming rules:**

- No `I` prefix on interfaces and no `Type` suffix on types.
- Durations always carry their unit: `_MS` or `_SECONDS` on constants, `Seconds` or `Ms` on variables and props (`carouselSeconds`, `nowMs`).
- Booleans read as a state: `online`, `driven`, `auto`, `active`. Use an `is` or `has` prefix where the bare word would be ambiguous (`isSample`).
- Handlers are named for what they do (`join`, `step`, `pickFilter`). Listeners attached to the document or window start with `on` (`onVisible`).
- Async functions have no `Async` suffix. The return type already says so.
- Short names (`e`, `r`, `j`) are acceptable only inside a few lines where the meaning is plain. Anything that lives longer gets a full name.

### React patterns

Components are function components with hooks. Pages are server components. The two interactive surfaces, the sign (`src/components/Screen.tsx`) and the phone page (`src/app/join/Controller.tsx`), are client components that receive their first data from the server as props. See [sign display](03-sign-display.md) and [phone control](04-phone-control.md) for what they do.

#### Effects: intentional dependencies

`react-hooks/exhaustive-deps` is a warning, not an error. Every dependency must be intentional. If one is left out, a comment on that line says why. Every effect that starts a timer, a listener or an observer returns a cleanup that stops it.

```tsx
useEffect(() => {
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
```

This is the error page (`src/components/CalendarScreen.tsx`): it asks the server every half minute and reloads only once the server answers.

#### Refs for values read but not reacted to

When a timer or callback needs the latest value but must not restart when it changes, keep the value in a ref and assign it during render:

```tsx
const eventsRef = useRef(events);
eventsRef.current = events;

/** Move the featured event on by itself, around the next four. */
const step = useCallback((delta: number) => {
  const count = Math.min(eventsRef.current.length, LIST_ROWS);
  if (!count) return;
  const from = focusRef.current < count ? focusRef.current : -1;
  setFocusId(eventsRef.current[(from + delta + count) % count].id);
}, []);
```

`step` never changes identity, so the carousel timer that calls it is not torn down every time the list refreshes.

#### Event handlers over effects

Work that answers a person's action belongs in the handler for that action. Effects are for staying in step with something outside React: timers, the control route, the layout.

```tsx
const join = async () => {
  setError(null);
  setStage("connecting");
  joined.current = code.trim().toUpperCase();
  try {
    const j = await call({ action: "join" });
    guestId.current = j.guestId ?? null;
    setStage("live");
  } catch (e) {
    setError(e instanceof Error ? e.message : UNREACHABLE);
    setStage("start");
  }
};
```

A promise started from a handler or an effect and not awaited is marked with `void` (`void poll();`), so that it is clear the result is deliberately ignored.

#### Derived data

Anything that can be computed from props and state is computed, not stored. Use `useMemo` when the work is more than trivial, and plain expressions otherwise.

```tsx
const nowLocal = minute === null ? null : torontoIso(minute * 60_000);
const upcoming = useMemo(() => (nowLocal === null ? data.events : data.events.filter((e) => notEnded(e, nowLocal))), [data.events, nowLocal]);
const events = useMemo(() => applyFilter(upcoming, filter), [upcoming, filter]);
```

#### Component patterns summary

| Pattern | Use | Avoid |
|---------|-----|-------|
| One-time setup | `useEffect(() => { ... }, [])` with a cleanup | An effect that restarts on every render |
| Reading the latest value in a timer | `useRef`, assigned during render | Putting the value in the dependency list |
| Responding to a person's action | An event handler | `useEffect` watching state |
| Derived data | `useMemo` or an inline expression | `useState` plus `useEffect` to keep a copy in step |
| Stable callbacks used by effects | `useCallback` with intentional dependencies | A new function every render |
| Restarting an animation for new content | A `key` on the element (`key={e.id}`) | Toggling classes from an effect |
| Small presentational pieces | A component in the same file as its only user (`Row`, `Featured`) | A new file for every fragment |

### Styling: Tailwind first

All styling is Tailwind utility classes. Colours, radii, shadows and the typefaces are tokens of the shared theme, `packages/prototype-theme/theme.css`, imported by `src/app/globals.css`, which adds the sign's own tokens (line heights, letter spacing, animations) and utilities. There are no CSS modules, no styled components and no per-component style sheets.

Inline `style` is allowed only for values that cannot be known until the page is running: positions measured from the layout and durations that come from settings. Every such use is marked with a `dynamic-style: <reason>` comment directly above the element.

```tsx
{/* dynamic-style: the duration comes from the CAROUSEL_SECONDS setting */}
{auto && (
  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 block h-8 origin-left animate-countdown bg-progress motion-calm:animate-none" style={{ animationDuration: `${carouselSeconds}s` }} />
)}
```

A fixed colour, size or spacing in a `style` attribute is a defect. So is a hex colour in a class list.

### Themes: role tokens only

**No raw colours in components.** A component names a colour only through a role token of the shared theme: `bg-surface`, `text-ink`, `text-ink-muted`, `border-rule`, `border-rule-subtle`, `bg-panel`, `bg-date`, `bg-footer`, `text-footer-ink`, `border-connector`, `bg-highlight` and the rest listed in `theme.css`. Never a hex value, never a palette token (`bg-tmu-blue`, `bg-tmu-gold`), never Tailwind's own colours (`bg-white`, `text-black`, `border-black`, `bg-sky/35`), and never an opacity modifier on a role (`text-ink/80`): a translucent shade a theme needs becomes a token of its own, so the contrast check can see it. Each theme maps the roles onto the TMU palette under `[data-theme="..."]`, so a component written with roles works in every theme.

Two exceptions, each fixed by a rule outside theming: QR codes use `bg-qr-light`, `fill-qr-light` and `fill-qr-dark`, which are black and white in every theme because a code must be pure black on white to scan; and the DME wayfinding mark's fixed version (`RingMark version={1}`) names its palette colours, because a mark's version is a brand rule.

**Adding a role.** Add it to the `@theme` block in `theme.css` with its `tmu-libraries` value and to every `[data-theme]` block, then, if it is a text colour or a background text sits on, to `contrast-pairs.json`. `pnpm contrast` (and the smoke test) must pass for every theme.

**Structural differences** that a token cannot express use one variant per theme: `puncher:`, `library:`, `editorial:` (both of those), `tmu:`. Keep them small: a panel instead of a band, a stacked date block, a two-part headline. A variant that hides something in one theme leaves the default's markup and layout untouched, so the default theme stays pixel for pixel as it was. Radii and shadows are utilities that read theme numbers (`rounded-panel`, `rounded-row`, `rounded-tile`, `rounded-qr`, `rounded-control`, `shadow-panel`); in `tmu-libraries` they draw nothing, so they can be applied unconditionally.

**Motion** uses `motion-calm:` (the `MOTION` setting at `reduced` or `off`, or the device's reduced-motion setting) in place of `motion-reduce:`. See [Accessibility and language](#13-accessibility-and-language).

The sign and the phone page use different units. The rules for each are in [Sign display conventions](#9-sign-display-conventions).

## 3. Code structure

### File structure

```
src/
  app/
    layout.tsx, page.tsx              # shell, the sign
    error.tsx, global-error.tsx       # the quiet calendar page shown if a page or the shell fails
    globals.css                       # imports the shared theme; the sign's own tokens, the design pixel, utilities
    join/                             # the phone page: page.tsx (server), Controller.tsx (client), parts.tsx
                                      #   (its themed pieces), Analytics.tsx (the optional Google tag)
    api/                              # control, events and time routes, one route.ts each
  components/                         # client components used by pages: Screen, CalendarScreen, Qr, Credit,
                                      #   LiveBadge, touch (tap targets and the sign-up sheet, TOUCH=1 only);
                                      #   footer.ts holds classes the two footers share
  lib/                                # logic with no JSX: types, formatting, data, store, settings,
                                      #   browser requests (net.ts), usage statistics (ga.ts, analytics.ts)
  middleware.ts                       # the phone page's security policy and the ?theme= preview, per request
  data/                               # the saved events snapshot
packages/prototype-theme/             # the shared theme (tmu-prototype-theme): theme.css (palette, role tokens per
                                      #   theme, variants, utilities), src/ (theme ids, palette), fonts.mjs,
                                      #   contrast-pairs.json. No React components
scripts/smoke.mjs                     # end-to-end check in Chrome
scripts/contrast.mjs                  # WCAG contrast of every theme's text roles
scripts/fonts.mjs                     # copies the fonts into public/fonts
public/brand/                         # the official logo, unmodified
public/fonts/                         # licensed fonts, not in the repository
```

- `src/lib` holds no React. `src/components` holds no data fetching beyond calls to this application's own routes.
- A component used by one route lives beside that route (`join/Controller.tsx`). A component used more widely lives in `src/components`.
- A file stays under about 300 lines of code. Past that, split it along a real seam.
- `archive/` holds superseded work. It is excluded from type checking and linting and nothing imports from it.

### Export discipline

- Named exports everywhere. Default exports appear only where Next.js requires one: pages, layouts, the error page and configuration files.
- No barrel files. Import from the module that defines the thing.
- A module exports only what another module uses. Helpers stay private.
- Shapes used on both sides of the network live in one place: `src/lib/types.ts` for events and `src/lib/control.ts` for phone control. They are never redefined locally.

### Module headers

A file that is not self-explanatory from its name opens with a header comment that says what it is for and what a maintainer must know before changing it: the fallbacks, the limits and the reasons.

Keep a header to a short paragraph or two. If it needs more, the module is doing too much. A header also lists the environment variables the module reads.

### API route handlers (App Router)

Route handlers live at `src/app/api/**/route.ts` and export `GET` and `POST` as arrow functions. The request and response shapes are specified in [API contracts](07-api-contracts.md). The rules:

| Rule | Detail |
|------|--------|
| Thin handlers | The handler validates, calls into `src/lib` and shapes the answer. Logic that could be reused or tested lives in `src/lib` |
| Caching is explicit | Every route sets `export const dynamic = "force-dynamic"` and sends `Cache-Control: no-store`. Where an answer may be reused, the reuse is done in memory on the server and says for how long: the events list is kept for `EVENTS_REFRESH_SECONDS`. A route's own `revalidate` must be a literal number fixed at build time, so it cannot follow a setting and is not used |
| One response helper | Each route builds its JSON responses through one helper, so the headers cannot be forgotten on an error path |
| Validate before work | Checks run cheapest first, and nothing is read from or written to the store until the request has passed them |
| Size limits | A request body has a stated maximum, checked against `Content-Length` and again against the text actually read |
| Errors are JSON | Every failure answers `{ "error": "<sentence>" }` with the right status. The sentence is fit to show to a person and reveals nothing internal |
| Never throw to the framework | The handler body is wrapped, and an unexpected failure answers 503 |

```typescript
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const POST = async (req: Request) => {
  if (!sameOrigin(req)) return json({ error: "Bad request." }, 403);
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "Bad request." }, 415);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json({ error: "Request too large." }, 413);
  // ...
};
```

Status codes are used consistently and each has one meaning: 400 for a malformed body, 401 for a missing or expired pass, 403 for another site or a wrong join code, 404 for an event no longer listed, 413 and 415 for size and content type, 429 for rate and capacity limits and 503 when the store cannot be reached. The full list is in [API contracts](07-api-contracts.md).

Limits and lifetimes are named constants at the top of the route (`MAX_BODY`, `MAX_GUESTS`, `JOIN_LIMIT`, `GUEST_TTL_MS`), each with its unit or a comment. No magic numbers in the handler body.

## 4. Type system

### Shared shapes

Types are the contract between the server and the two client surfaces. Each shape is declared once and imported by every side that uses it. Fields whose meaning is not obvious carry a one-line comment, especially where the format matters, as on `LibraryEvent.start` in `src/lib/types.ts`.

Use `interface` for object shapes and `type` for unions and derived types. Use `null`, not `undefined`, for a value that is known to be absent (`seatsLeft: number | null`), so that the difference survives JSON.

### Discriminated unions for request shapes

A request that can take several forms is a discriminated union on one field. Phone control uses `action` (`src/lib/control.ts`):

```typescript
export type ControlRequest =
  | { action: "join"; code: string }
  | { action: "poll"; code: string; guestId: string }
  | { action: "leave"; code: string; guestId: string }
  | { action: "set"; code: string; guestId: string; filter: EventFilter; focusId: string | null };
```

- The client builds requests against this type, so a missing field is a compile error. Derived forms are computed from it and never retyped by hand: `type NoCode<T> = T extends unknown ? Omit<T, "code"> : never;`.
- The server branches on the discriminant, and the last branch rejects anything it does not recognize. A new variant is added to the union, the client and the route in the same change.
- Closed sets of values are union types with a matching constant list for run-time checks (`EventFilter` and `FILTERS`). Lookup tables over a union are typed `Record<Union, T>` so that a new value cannot be forgotten (`FILTER_LABEL`).

### No `any` policy

`any` is not used. ESLint reports explicit `any` as an error.

| Situation | Use | Example in this project |
|-----------|-----|-------------------------|
| A parsed request body | `unknown`, then narrow to `Record<string, unknown>` and check each field | `control/route.ts` |
| A response from another service | An interface for the raw shape, with every optional field marked, then a function that converts it to the project's own type | `Raw` and `toEvent` in `events.ts` |
| A value that may be several primitive types | A function that takes `unknown` and returns the type wanted | `truthy`, `num` in `events.ts` |
| A caught error | `e instanceof Error ? e.message : <fallback>` | `Controller.tsx` |

```typescript
const parsed: unknown = JSON.parse(text);
if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not an object");
body = parsed as Record<string, unknown>;
```

**Type assertions** (`as`) are allowed in two places only: immediately after a check that proves the shape, as above, and on the JSON this application's own routes return, where the type is the shared one. Data from LibCal, the time server and the store is never trusted on an assertion alone: it passes through a function that checks what it uses. The non-null assertion (`!`) is avoided. Narrow instead.

## 5. Error handling

The sign must keep showing something useful whatever fails. The pattern is the same everywhere: try the best source and fall back to the next. The sign does not draw attention to a fallback; it stays useful instead.

On the sign, the viewer is told nothing: a fallback simply takes over. When LibCal cannot be reached the saved snapshot is shown (see [events data](02-events-data.md)); when the control route fails the sign keeps cycling by itself and the footer offers the events calendar instead of phone browsing; when a page fails, the error page is a poster for the events calendar (see [sign display](03-sign-display.md#when-something-fails)). On the phone page, a person is told plainly when there is something to do, such as joining again.

**Rules:**

- **Throw** for failures of infrastructure and for states that should be impossible. Throw a plain `Error` with a short message: ``throw new Error(`LibCal ${res.status}`)``.
- **Return `null`** for failures that are expected in normal running: a record that cannot be used, a pass that does not verify, a time that will not parse (`toEvent`, `readPass`, `parse`). The return type makes the caller handle it.
- **Catch at the boundary** where a fallback exists: the data loader, the route handler, the client fetch. Do not catch in between only to rethrow.
- **Never swallow silently.** An empty `catch` carries a comment that says what happens instead, such as `/* keep what we have */` where a failed refresh leaves the last good list on the sign.
- **Messages for people** are whole sentences in plain language that say what to do next: "Join again to continue.", "The screen is busy. Try again in a moment." They never include a stack trace, a status code or an internal name.

## 6. Code documentation

Comments use TSDoc block syntax (`/** ... */`) on declarations and `//` inside function bodies.

**Document:**

- Every exported function, component, type and interface, in a sentence or two.
- Every route: what each method does, who calls it and what it protects against.
- The reason behind anything a maintainer might be tempted to "fix": a deliberate fallback, an unusual comparison, a disabled lint rule.
- Fields whose format or unit matters.

**Do not document:**

- What the code already says. `seatsLeft: number | null` needs no comment.
- History. What changed and when belongs in version control.

Comments explain why, in plain sentences, in the same voice as the rest of the documentation. `@param` and `@returns` tags are used only when a parameter or result is not obvious from its name and type.

### Images and sources

These rules apply to everything in `docs/`.

- **Every external fact is cited.** A claim that comes from outside the project, such as a browser version, a vendor limit or a release date, links to its source, in the text or in the doc's list of sources.
- **Every image has a caption with a credit.** The caption describes the image, and a credit line under it gives the author, the source (linked) and the licence (linked), and says "modified" if the image was cropped, resized or otherwise changed. For example: "Photo: SimonWaldherr, Wikimedia Commons, CC BY 4.0, modified (cropped and resized)." Any use of AI to generate or alter an image is stated in the caption.
- **Only usable images.** An image is used only if it is openly licensed (public domain, CC0, CC BY or CC BY-SA, keeping share-alike terms), used with written permission or owned by the project. An image marked "all rights reserved", or whose licence is unclear, is not used.
- **Every image is recorded** in [`docs/assets/CREDITS.md`](assets/CREDITS.md), with its source, author, licence or permission, the changes made and where it is used. The PDF build warns about any image without a caption and credit.

## 7. Input validation

All data that crosses into the application is untrusted: request bodies, query strings, headers, environment variables and the answers of LibCal, the time server and the store.

### Validation strategy

| Boundary | How it is validated |
|----------|---------------------|
| `POST /api/control` body | By hand, in order: same origin, content type, size, JSON object, join code, signed pass, then each field for the action |
| Query string (`/join?code=`) | Upper-cased and cut to six characters before use |
| Environment variables | Parsed with a fallback and a permitted range (`numberSetting` in `src/lib/settings.ts`). Addresses must be `http` or `https`. A bad value falls back to the default and never stops the sign; an unknown `CONTROL_STORE` value is also noted once in the server log |
| LibCal records | Converted by `toEvent`. A record with no start time or no `https://` address is dropped |
| Time server answer | Parsed by `parse`. An answer more than a day from the server's clock is discarded |

### Hand-written validation

The project does not use a schema library. Validation is written by hand and that is acceptable at this size: there is one write endpoint, its body is under 600 bytes and has four actions with at most three fields each, and every check is a line that a reviewer can read beside the union type it enforces. A schema library would be a sixth runtime dependency for a few dozen lines of checks.

This decision is revisited when any of the following becomes true: a second endpoint accepts a body, a body gains nested or repeated structures, or the same shape must be validated in more than one place. Until then, the rule is that every field of a request is checked for type and for permitted values before it is used, and the checks sit together at the top of the branch that uses them.

### Input rules

- **Identifiers from a client** are accepted only if they match something the server already knows: an event that is listed and has not ended, a filter from `FILTERS`, a pass this deployment signed.
- **Addresses** that become links or QR codes must start with `https://`.
- **Text from LibCal** has markup removed and entities decoded before display, and is rendered as text by React. `dangerouslySetInnerHTML` is not used anywhere: QR codes are SVG elements written in JSX (`Qr.tsx`) and the font rules are the text of a `<style>` element (`layout.tsx`). A change that needs it must justify it in review.
- **Comparisons of secrets** use a constant-time comparison (`timingSafeEqual`).

## 8. Security standards

Deployment settings and the operational side of these rules are in [deployment and operations](05-deployment-and-operations.md).

### Secrets and environment variables

- No secret is ever committed. `.env*` files are ignored by git, except `.env.example`, which lists every variable with a safe example or an empty value.
- Secrets live in the host's environment settings (on Vercel, the project's environment variables). On a development machine, or on a device that runs the server itself, they go in `.env.local`.
- The secrets in this project are the store token and the optional key that signs passes. They are read only in server modules, which import `server-only` so that a mistaken import from a client component fails the build.
- A variable whose name starts with `NEXT_PUBLIC_` is sent to every browser. Nothing secret may ever use that prefix. The join code uses it because the code is printed on the sign.
- Every variable has a default that works for local development, is read in one module and is documented in that module's header, in `.env.example` and in the settings table of [deployment and operations](05-deployment-and-operations.md#settings). All three change together. The README lists only the few settings most deployments change.
- A setting that may differ between deployments of the same build is read on the server when it is needed, not fixed into the build with a `NEXT_PUBLIC_` name, and is passed to the browser as a prop or an attribute (`PUBLIC_URL`, `CALENDAR_URL`, `EVENTS_REFRESH_SECONDS`).
- Secrets, passes and network addresses are never logged and never included in an error message.

### Security headers

Every response carries the headers set in `next.config.ts`: a Content Security Policy that allows this site only (plus `https:` images, for LibCal), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN` and a `Permissions-Policy` that turns off the camera, microphone and location. Only this site may show the pages in a frame, unless `FRAME_ANCESTORS` lists other `https` origins (such as a signage player's web view): they are then added to the policy's `frame-ancestors` and `X-Frame-Options`, which cannot name other sites, is left out. These headers are written into the build, so a change to them needs a new build. The one exception is the policy of the phone page, which `src/middleware.ts` sends on each request so that it can follow the request-time analytics setting: the build-time rule leaves `/join` out, so that no response ever carries two policies. A change that needs a new source in the policy states why in a comment beside it.

### Third-party scripts

The application loads no script from another site, with one optional exception: the Google Analytics tag on the phone page. Any third-party script follows the same rules:

- **Only behind a setting.** It is off unless a setting turns it on. With the setting absent, the page sends no request to the third party, sets no cookie and keeps its security policy unchanged.
- **Only where it is needed.** It loads on the pages that need it and nowhere else. The sign never loads analytics.
- **The policy is opened narrowly.** Only the hosts the script needs are added, only to the directives that need them (`script-src`, `connect-src`), only on the pages that load it and only while the setting is on. Never a wildcard such as `https:` for scripts or connections.
- **Through one wrapper.** Calls go through one small module whose functions do nothing when the script is off (`src/lib/analytics.ts`), with typed event names and parameters, so that components need no checks.
- **Nothing personal.** Never a pass, an identifier, a label, a code or free text in what is sent.
- **Loaded with `next/script`.** No new dependency for it.
- **Tested without reaching the third party.** The smoke test answers its requests itself.
- **A documented decision first,** with the privacy review it needs. See [the usage statistics decision](decisions/2026-12-03-usage-statistics.md).

### Privacy

The application keeps nothing that identifies a person. A phone is a random identifier with a last-seen time. A network address is used only as a short keyed hash, for rate limiting, and expires within two minutes. New code must not add accounts, cookies, analytics or any stored value tied to a person without a documented decision. The optional usage statistics on the phone page have one: [usage statistics](decisions/2026-12-03-usage-statistics.md). They are off by default and send only fixed codes, counts and event ids. They set no cookie unless `GA_STORE_COOKIES` is on.

## 9. Sign display conventions

### The design pixel

The sign fills whatever display it is on. To make that possible, nothing on the sign is sized in CSS pixels or rems. Every size is in **design pixels**: one design pixel, `--u`, is 1/1080 of the width or 1/1920 of the height of a portrait display, whichever is smaller. On a landscape display it is measured against 1920 by 1080. It is defined once, on `.screen` in `src/app/globals.css`:

```css
.screen {
  --u: min(calc(100vw / 1080), calc(100vh / 1920));
  --spacing: var(--u);
}
@media (orientation: landscape) {
  .screen {
    --u: min(calc(100vw / 1920), calc(100vh / 1080));
  }
}
@supports (height: 100dvh) {
  .screen {
    --u: min(calc(100vw / 1080), calc(100dvh / 1920));
  }
  @media (orientation: landscape) {
    .screen {
      --u: min(calc(100vw / 1920), calc(100dvh / 1080));
    }
  }
}
```

The height is measured in `vh`, and in `dvh` where the browser knows that unit, so older display players still get a working layout. A custom property cannot fall back by itself (an unknown unit fails only where the value is used), which is why the `dvh` version sits behind `@supports`.

Because Tailwind's `--spacing` is set to `--u` inside `.screen`, every spacing and sizing utility there counts in design pixels. Font sizes and border widths have their own utilities, because Tailwind's built-in ones are in rems and CSS pixels.

| Need | Write | Meaning |
|------|-------|---------|
| Height, width, padding, margin, gap | `h-190`, `px-56`, `gap-28`, `size-170` | That many design pixels |
| Font size | `fs-52` | 52 design pixels |
| Border width, all sides | `bd-4` | A solid border that many design pixels wide on every side. The colour comes from `border-*` |
| Border width, one side | `bd-t-4`, `bd-l-12` (also `bd-r-*`, `bd-b-*`) | The same on one side. Combine with `bd-*` to thicken one side: `bd-4 bd-l-12` |
| Line height | `leading-heading`, `leading-copy`, `leading-snug`, `leading-tight` | Theme tokens (`--leading-heading`, `--leading-copy`) and Tailwind's own steps. Unitless, so they scale with the font size |
| Letter spacing | `tracking-widest`, `tracking-code` | In `em`, so it scales with the font size. `tracking-code` spaces out the join code |
| Landscape layout | `landscape:` variant | A grid of two equal columns on a landscape display (`landscape:grid landscape:grid-cols-2`) |

**Rules for anything inside `.screen`:**

- Do not use `px`, `rem` or viewport units in a class or a style sheet rule. Do not use Tailwind's `text-*` size utilities or `border-<n>` width utilities.
- Design against the 1080 by 1920 portrait layout. A value is the number of pixels it would be on that display.
- Positions measured in JavaScript are in real pixels and go in inline `style`, marked `dynamic-style`. When a measured value is combined with a fixed thickness, combine them in CSS: `calc(${Math.min(cardMid, rowMid)}px - var(--u) * 6)`.
- Parts of the layout have fixed heights so that the list never moves and no text is cut off. Text that may be long is limited with `line-clamp-*` or `truncate`.

The phone page and the error page are ordinary responsive pages outside `.screen`. They use Tailwind's standard scale (`text-lg`, `border-4`, `min-h-11`), not design pixels and not arbitrary pixel values.

### TMU brand rules in code

The sign carries the Toronto Metropolitan University Libraries brand, and the brand rules are enforced in code as follows.

| Rule | In code |
|------|---------|
| TMU Blue is `#004c9b` and TMU Gold is `#ffdc00` | Defined once as `--color-tmu-blue` and `--color-tmu-gold` in the shared theme's palette and reached through role tokens. No other shade of blue or gold is introduced, apart from the library theme's poster blues, which are defined beside them |
| Type is only ever black or white | Every text role is black or white in `tmu-libraries` (and in the other themes, apart from the documented exceptions in [03 - Sign Display](03-sign-display.md#themes): the puncher theme's TMU Blue address and grey secondary text, and the library theme's blue "Featured" tag text). Blue, gold and the secondary colours are surfaces and rules. White type sits on blue or black, and black type sits on white or gold |
| Sentence case | Headings, labels and buttons capitalize the first word and proper nouns only: "Workshops and events", "Browse on your phone". No all-capitals text, apart from the join code itself |
| The official logo is never modified | `public/brand/tmu-libraries.png` is the official lock-up. It is shown in full colour on white, with its proportions kept (`w-auto`) and clear space around it. It is never recoloured, cropped, stretched, redrawn, overlaid or given an effect |
| Replica Std is licensed | A web font licence must be purchased before production use. Fonts come from the shared TMU fonts folder with `pnpm fonts`, never from a download. The font files are not in the repository. `public/fonts/` is ignored by git, the build picks up licensed files placed there and Arial, the brand's named fallback, is used until then. Never commit a font file or load the typeface from a third party |
| Colours come from tokens | A hex value appears in the shared theme (`packages/prototype-theme/theme.css`) and nowhere else in styling. The one repeat is the palette in `packages/prototype-theme/src/palette.ts`, for the browser theme colour, which cannot read a token; the two must match. QR codes use the `qr-dark` and `qr-light` tokens, which never change, because a code must be pure black on white to scan |
| Non-default themes need approval | Only `tmu-libraries` may be shown on a public display. `dme-puncher`, `library` and `acid-rave` stay behind `THEME` until TMU's brand team approves them |

Wording on the sign follows the same care: times read "3 p.m." and "3:30 p.m.", ranges use "to", and dates and numbers are formatted with `Intl` in the `en-CA` locale. People who use the Library are learners. Write "learner" in interface text and comments unless something applies to students only.

## 10. Time handling

LibCal gives event times as Toronto local time with no zone, for example `2026-12-04T15:00:00`. The servers that run this application are on UTC and the displays may be set to anything. The rules below keep "has this event started?" and "has it ended?" correct everywhere.

1. **Never pass a LibCal time to `new Date()` or `Date.parse()`.** Either would read it in the zone of whatever machine runs the code, and a host on UTC would drop events hours early.
2. **Compare as text.** Convert the current moment to the same form with `torontoIso(ms)` and compare the two strings. The form sorts correctly as text.
3. **Format from the parts.** `eventParts` splits the string and formats the pieces. It never converts the time to another zone.
4. **"Now" is a number of milliseconds from the synced clock**, not the device's clock. The sign and the phones take their time from the server (`/api/time` and the `now` field of every control response) and keep an offset from their own clock.
5. **The zone is named once**, as `TZ` in `src/lib/format.ts`.

```typescript
const nowLocal = torontoIso(minute * 60_000);
return data.events.filter((e) => notEnded(e, nowLocal)); // e.end > nowLocal, in src/lib/format.ts
```

Durations in code are milliseconds unless the name says seconds.

## 11. Unattended operation

The sign runs for days with nobody watching it, so one stalled request or one failed render must not stop it.

- **Every `fetch` carries a timeout.** A request without one is a defect. In the browser, every request goes through `fetchJson` in `src/lib/net.ts`, which builds the limit from an `AbortController` and a timer that it always clears. `AbortSignal.timeout()` is not used in browser code, because display players with Chromium before 103 or Safari before 16 lack it, and there every request would fail silently. Server code runs in Node.js and passes `signal: AbortSignal.timeout(<ms>)`. The limit is a named constant: eight seconds for the browser and for LibCal, four seconds for the store and the time server.
- **Client requests for live state pass `cache: "no-store"`.**
- **Polling reschedules itself after each answer** (`setTimeout` in a loop), so slow answers cannot pile up. Every timer is cleared in the effect's cleanup.
- **A failed refresh keeps the last good data.** The display never goes blank because one request failed.
- **Recovery needs no person.** The error page and the reload for a new build both ask the server for the page first, with a time limit, and reload only when it answers; otherwise they try again later (`reloadIfServerAnswers` in `src/lib/net.ts`). A reload into a server that is down would leave the display on the browser's own error page.
- **New builds are detected by the server's word alone.** The browser code carries no build id of its own. The control route reports the id Next.js writes once per build (or the deployment id on Vercel); the sign remembers the first value it receives and reloads only when a later answer differs, at most once every five minutes so that it cannot loop. Nothing fixed into the build at configuration time may be used for this, because the configuration is evaluated more than once per build.
- **Failures are quiet.** The sign never announces a failure to the people walking past. When phone control does not answer, the footer offers the Library's events calendar; when a page fails, the error page is a calendar poster. Messages on the phone page are kept for things the person can act on, in plain and calm words.
- **Calls to other services are rationed.** Each server asks LibCal at most once every `EVENTS_REFRESH_SECONDS` (default 300) and the time server at most once a minute, however many signs and phones are connected. With several server instances, each keeps its own copy. A new call to an outside service states its rate in a comment.

## 12. Testing and quality gates

There are three layers of checking: the type checker, ESLint and an end-to-end smoke test. `scripts/smoke.mjs` drives Chrome through Puppeteer and runs 50 checks against a running server: the control route, the featured event, QR codes and the public address they use, the logo, the clock source, seven display sizes, joining from a phone page, refused bad requests, picking, stepping, filtering, console errors, the calendar footer while phone control is down, the quiet error pages of the sign and the phone page, the absence of any request to Google, the theme and motion attributes and every theme's text contrast. The failures are produced inside the test by answering the page's own requests, never by anything a visitor could trigger. The server under test must have `PUBLIC_URL` set to an address that is not local. Three more run when `SMOKE_NO_PUBLIC_URL` names a second server with no public address: its footer must offer the events calendar, `?theme=` must not restyle it and, started with `MOTION=off`, nothing on it may move. With `SMOKE_THEME_PREVIEW=1`, against a server with `THEME_PREVIEW=1`, every theme is screenshotted and checked in portrait and landscape (58 checks with both). An opt-in run with `SMOKE_GA=1`, against a server started with a made-up `GA_MEASUREMENT_ID`, checks the optional usage statistics (58 checks). No test run ever sends anything to Google. Accessibility is checked by hand with Lighthouse, Sa11y and a keyboard pass.

The smoke test is the regression suite. A change that adds behaviour a person can see adds a check for it. A change to the layout is run through all seven display sizes, because the test asserts that the sign fills the display, shows four rows and cuts nothing off.

### Quality gates

A change is ready only when every gate passes.

| Gate | Command or method | Threshold |
|------|-------------------|-----------|
| Build | `pnpm build` | Succeeds with no errors |
| Type check | `pnpm typecheck` | 0 errors |
| Lint | `pnpm lint` | 0 errors, 0 warnings |
| Smoke test | `pnpm smoke`, against `pnpm dev` or `pnpm build && pnpm start`, with `PUBLIC_URL` set (for example `http://events-signage.test`) | Every check passes. Chrome is found through `CHROME_PATH` |
| Lighthouse | Run in Chrome against `/` and `/join` | Accessibility score of 100 on both |
| Sa11y | Run against `/` and `/join` | 0 errors. Every warning is reviewed and explained |
| Keyboard pass | By hand on `/join` | Every control is reachable and operable by keyboard, focus is always visible and focus lands on the status heading after joining |

To build and test while another server is running from the same folder, set `NEXT_DIST_DIR` (for example to `.next-verify`) for both the build and `next start`, so the test build is written beside the running one instead of over it.

The accessibility gates are re-run for any change to markup, colour or wording, and the outcome is added to the audit record. The current record is the [accessibility audit of 2 December 2026](audits/2026-12-02-accessibility.md).

## 13. Accessibility and language

The target is WCAG 2.2 level AA. The audit record and the reasoning for each criterion are in the [accessibility audit](audits/2026-12-02-accessibility.md). In code this means:

- **Semantic HTML first.** `main`, `header`, `footer`, `nav`, `section`, `article`, lists and real `button` and `a` elements. One `h1` on each page and headings in order.
- **Every image has alternative text.** The logo's is the full name of the organization. A QR code is `role="img"` with a label that says where it leads. Decorative elements (the band, the connecting line, the countdown bar, empty rows) are `aria-hidden="true"`.
- **State is exposed, not only shown.** `aria-pressed` on the filter buttons, `aria-current` on the featured row, `role="alert"` on errors and `aria-live="polite"` on the panel that mirrors the sign.
- **Focus is managed.** When the phone page replaces its form with the list, focus moves to a heading that announces the change.
- **Colour is never the only signal** and contrast always meets AA. Keeping type to black or white on the brand's surfaces ensures this.
- **Motion respects the viewer.** With `MOTION=reduced` or `off`, or under `prefers-reduced-motion`, every element that moves turns its own motion down with a `motion-calm:` class: `motion-calm:animate-none` on animations, `motion-calm:transition-none` on transitions, `motion-calm:hidden` on the sweep across the band, which only decorates, and `motion-calm:animate-fade-in` where new content should still be seen to change. `MOTION=off` also stops everything through a rule in the shared theme. New animation is defined as a token in `globals.css`, and the element that uses it carries the matching `motion-calm:` class in the same change. Do not use `motion-reduce:`, which follows the device setting only.
- **Targets on the phone page** are at least 24 by 24 CSS pixels, with 44 as the aim.
- **Text on the sign is sized for distance** and is never cut off. The smoke test checks for clipped text at every display size.
- **The sign is not interactive by default.** Without `TOUCH=1` it has no focusable elements. With it, every tap target is a real `button` with a label, a focus ring for keyboard focus only (`focus-visible:`) and at least 44 CSS pixels in each direction, and a sheet is a modal dialog that takes focus and closes with Escape. Tap targets are drawn only when touch is on, so the default sign does not change. The phone page remains the accessible equivalent, and anything added to the sign must also be reachable there.

**Language.** The interface is English, declared as `lang="en-CA"`, with Canadian spelling. Dates, times and numbers are formatted with `Intl` in the `en-CA` locale. Interface text is written in place, in plain language and sentence case. It has not been extracted for translation.

## 14. Code review checklist

- [ ] **Correctness.** Are the empty and failing cases handled (no events, LibCal down, store down, a request that never answers), and does every fallback leave the sign useful without announcing the failure?
- [ ] **Unattended running.** Does every new `fetch` have a timeout, is every timer and listener cleaned up and can the sign recover with nobody present?
- [ ] **Security and privacy.** Is every input validated at the boundary with a size limit, are secrets out of the repository and out of `NEXT_PUBLIC_` variables and is nothing tied to a person stored or logged?
- [ ] **Code style.** Arrow functions, no classes, no `any`, shared types imported from `src/lib`, exported code documented?
- [ ] **Sign and brand.** Design pixels only, colours from tokens, inline `style` only with a `dynamic-style` comment, black or white type, sentence case, logo untouched?
- [ ] **Time.** Compared as text with `torontoIso`, never through `new Date()` on a LibCal string?
- [ ] **Quality gates.** Build, type check, lint and smoke test pass, with a new check for new behaviour, and the accessibility gates re-run if markup, colour or wording changed?
- [ ] **Maintainability.** Is the change minimal, is any new dependency justified and would a new maintainer understand it without asking?

## 15. Current gaps

The code is a proof of concept. These are the places where it does not yet meet the standards above, or where a standard is held by review alone. None of them affects what the sign shows.

| # | Gap | Standard affected |
|---|-----|-------------------|
| 1 | No formatter is installed or configured. The format in section 2 is followed by hand, and some lines in `Screen.tsx`, `Controller.tsx` and `control/route.ts` are very long | Formatting |
| 2 | No unit tests and no unit test runner. Pure logic such as `torontoIso`, `eventParts`, `seatsText`, `toEvent` and pass verification is covered only indirectly by the smoke test | Testing |
| 3 | ESLint enforces only the two Next.js presets. Arrow functions only, no classes, inline `style` only when marked, the file length limit, import order and unawaited promises are held by convention and review. The code currently follows them, apart from gap 4 | ESLint |
| 4 | `Screen.tsx` is about 480 lines, over the 300-line guide. The measuring and band logic is the natural part to move out | File structure |
| 5 | Stricter compiler options are not enabled: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` and `noFallthroughCasesInSwitch`. `allowJs` is on although the application has no JavaScript source | TypeScript configuration |
| 6 | Type-aware lint rules are not enabled. The sign and the phone page take the JSON of this application's own routes on an assertion, without a check of its shape, so a malformed events list from the server would make the page fail (the error page then shows the events calendar and the page recovers by itself) | No `any` policy |
| 7 | The pnpm version is not pinned in `package.json` (`packageManager`). Node.js is, under `engines` | Runtime and package manager |
| 8 | A sign that loads one build's page but whose first control answer comes from a newer build (a deployment landing in the same second) remembers the newer id and does not reload until the build after. The next deployment corrects it | Unattended operation |
| 9 | The page shown when the root layout fails (`global-error.tsx`) is not covered by the smoke test, and it always uses the built-in calendar address, because without the layout the `CALENDAR_URL` setting cannot reach it | Testing |
| 10 | A test build in `.next-verify` makes `next build` add `.next-verify/types/**/*.ts` to the `include` list in `tsconfig.json` and point `next-env.d.ts` at that folder. Both are put back by hand after testing | TypeScript configuration |
| 11 | The project is not yet in a git repository, so there is no continuous integration and no pre-commit check. The quality gates are run by hand | Quality gates |
| 12 | Lighthouse and Sa11y are run by hand in a browser. They are not installed in the project or scripted | Quality gates |
| 13 | The default Chrome location in `scripts/smoke.mjs` is specific to one operating system. Elsewhere, `CHROME_PATH` must be set | Smoke test |
| 14 | The Redis path of the store has been written but not yet run against a real store. The tests ran with the in-memory store | Testing |
| 15 | Licensed font files cannot reach a deployment made from the repository, because the folder is ignored. How they reach the host needs a decision | Brand rules |
| 16 | Interface text is written in place and is English only | Language |

When a gap is closed, the tooling or code change and the update to this table land together.

## Related documentation

- [00 - Executive summary](00-executive-summary.md): what the sign is for and the key decisions
- [01 - System architecture](01-system-architecture.md): the parts of the application and how they fit together
- [02 - Events data](02-events-data.md): LibCal, the events shape and the saved snapshot
- [03 - Sign display](03-sign-display.md): layout, the featured event and the carousel
- [04 - Phone control](04-phone-control.md): joining, polling and the protections on the control route
- [05 - Deployment and operations](05-deployment-and-operations.md): the deployment shapes, settings, the store and running unattended
- [07 - API contracts](07-api-contracts.md): request and response shapes for every route
- [Accessibility audit, 2 December 2026](audits/2026-12-02-accessibility.md): results against WCAG 2.2 level AA
