# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SPCT Grand Alumni Homecoming 2027, built from the "SPCT Alumni Homecoming — UI Design" artifact. One SPA, two sites:
- **Public site** for alumni at `/spct/alumni/` — home, the 7-step registration (`/spct/alumni/register/…`), the event pass, My Registration (`/spct/alumni/my-registration`, email-link sign-in), Homecoming (`/spct/alumni/homecoming`, the event details from the site data), Program (live on event day: it checks again every minute that day), Batches (counts per batch, never names), Sponsors (top tier as cards, the next as logos, the rest as names), FAQs (topic in `?topic=`), and Announcements (`/spct/alumni/announcements`, each at `/announcements/<slug>`; bodies are a small Markdown subset read by `src/utils/markdown.utils.ts`, never rendered as HTML). Contact, Privacy and Terms are still placeholders.
- **Staff app** at `/spct/alumni/admin/` — registrants, payment verification, check-in, raffle, CMS, reports, settings. Built: the dashboard and the CMS (Homepage, Announcements list + editor at `cms/announcements/<id|new>`, Program, Sponsors, FAQs, Gallery); the rest are placeholders.
 React 19 + TypeScript + Vite SPA; Ant Design v5 for UI, TanStack Query for data, Zustand for shared state, vanilla-extract for styling. Served at `/spct/alumni/` on the portal host; the DCWD portal (`/apps`) signs users in.

## Commands

- `npm run dev` — dev server; public site at `http://localhost:5173/spct/alumni/`, staff app at `/spct/alumni/admin` (or `/spct/alumni/auth?token=<token>` to sign in through the portal)
- `npm run build` — `tsc -b` (fails on any type error, including unused imports/vars) then `vite build` into `build/`
- `npm run lint` — ESLint
- `npm test` — Vitest (`npx vitest run <path>` for one file)
- `npm run preview` — serve the production build

## Environment

No `.env` is committed except `.env.example`. `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` switch the app onto Supabase (see Backend below); without them it runs on the mock. `VITE_API_BASE_URL_DEV` is the primary API (must serve `GET account/me`); `VITE_EMPLOYEE_IMAGE_API_URL` / `_KEY` are the HR 201 photo service for the sider avatar (initials show without them). Keys belong in env files only, never in code.

## Architecture

**Staff sign-in, with Supabase:** Supabase email login. `/spct/alumni/auth` (`staffSignInPath`) is the sign-in page (`StaffSignIn`) and where the emailed link comes back. `useViewHook` reads the session and calls `staff_profile()` behind the loading screen (it links the login to the `staff_users` row with the same email and returns the role and permissions, mapped to `IAccountResponse`); a 401/403 signs that login out and the page shows why (`signInError` in the account store). `ProtectedLayout` sends anyone not signed in to the sign-in page; logout signs out of Supabase.

**Staff sign-in, without Supabase:** the portal sends staff to `/spct/alumni/auth?token=…`. `useViewHook` (`src/hook/view/view.hook.ts`) stores the token before the first render, calls `account/me` behind the loading screen, saves the account and token to localStorage (`sa-token`, `sa-user`), and only then creates the router. There is no sign-in gate: every page opens without a token (the `/unauthorized` screen and route guards were removed), and the header falls back to "Signed in" with no account. A 401/403 from `/me` clears the session. All session reads go through `src/utils/auth.storage.utils.ts`.

**Public site.** `src/routes/public.routes.ts` under `PublicLayout` (its own ConfigProvider: the "Maroon Fiesta" theme from `buildPublicThemeConfig` — maroon `#6B1E2A`, Archivo / Public Sans / Dancing Script, gold `#E8B931` call-to-action pills — light only). Styles in `src/styles/public/` use the fixed `PUBLIC_COLORS`, not theme vars. The page scrolls inside `#public-scroller`, not the body. The wizard is `RegisterLayout` + one page per step (`src/hook/public/register.steps.ts`); answers live in `useRegistrationDraftStore` (sessionStorage), steps can't be skipped (`completed`), and Alumni Only skips the guests step. An event's `startsAt` may be a bare date (`"2027-05-16"`) while the time isn't announced; check `hasClockTime` (`src/utils/format.utils.ts`) before printing a time. Pricing: `priceRegistration` (₱1,500 + guests × the type's guest fee). The registrant's session is `useRegistrantSessionStore` (localStorage `sa-registrant`) — separate from the staff token; submitting or opening the emailed link sets it — with Supabase the link carries a Supabase login, which `public_session_from_login()` swaps for a session token before signing that login out; the mock's link is `/my-registration/record?token=…`. The public mock (`src/services/mock/mock.public.ts`) writes into the same registrants as the admin mock, so a new registration shows on the dashboard; it returns a `previewToken` so the sign-in link can be opened without email. The start-up splash (dressed as the home page's hero) shows on both sites. An unknown address — under `/spct/alumni` or outside it altogether (the `pagesOutsideBase` plugin in `vite.config.ts` and the last rewrite in `vercel.json` send those to the app) — shows `PublicNotFound` inside the public layout; unknown `/admin/…` addresses keep `ErrorView` through their own `${adminPath}/*` route, which must stay or the public splat catches them.

**Routes are data.** `src/routes/protected.view.routes.ts` is the nav tree (`IRoute`: `key`, `label`, `icon`, `isNotNav`, `badge`, `role`). Top-level entries are the sider's admin sections (flat, no submenus); a section's labelled children are drawn as the underline tabs under its title by `PageHeader` (`src/components/common/page/PageHeader.tsx`), and its bare URL redirects to the first tab (`openTab`). `badge` shows a live count beside a sider entry (`useNavBadgesHook`). `buildFullPaths` / `addCrumbsToRoutes` (`src/utils/route.utils.ts`) compute full paths and crumbs. Add a route entry rather than hand-writing paths, menu items or tabs; unbuilt screens use `createPlaceholder("Screen name")`.

**Nav tree context.** `src/routes/nav.tree.ts` imports every page, so only layout code may import it. `ProtectedLayout` provides it through `NavTreeContext`; pages and `PageHeader` read it with `useCurrentSection()` (`src/hook/layout/nav.hook.ts`).

**Path constants** (including each admin section's path) live in `src/routes/common/main.route.ts`, a leaf module (imports nothing). Importing them from a module that also imports pages causes a circular import and a TDZ crash at load. `appPath` must match Vite's `base` in `vite.config.ts` — the router has no `basename`.

**Data layer — page → hook → data hook → service → axios.** Pages are presentational and call one `use*Hook` (`src/hook/<area>/`). Data hooks (`src/hook/data/**`) wrap `useQuery`/`useMutation` and own query keys. Services (`src/services/data/**`) are plain objects returning `res.data`. Models are `I`-prefixed under `src/models/`, with `*.request.ts` and `*.response.ts` kept separate. The Dashboard feature (registrants table + payment review drawer) is the reference implementation.

**Backend: Supabase or the mock.** Each service (`src/services/data/**`) calls `supabaseAdminApi` / `supabasePublicApi` (`src/services/supabase/`) when `isSupabaseConfigured` (`src/utils/supabase.utils.ts`: both keys set, and never under Vitest), else `mockApi` / `mockPublicApi` (`src/services/mock/` — a seeded in-memory dataset; changes last until reload, and only the live event has data). Both answer with the same models, so hooks and pages don't change. Nothing outside `src/services/` may import the mock or the Supabase modules. The CMS content lives in one mock store (`mock.cms.ts`) that the public mock (announcements, program, sponsors, FAQs, site) reads, so a staff edit shows on the public site; CMS images upload first (`CmsServices.uploadImage` → `bucket/file`) and the save sends that path. The Supabase side calls database functions only (`supabase/05_frontend_api.sql`, plus `06_public_announcements.sql` for announcements, `07_public_pages.sql` for Program, Batches, Sponsors and FAQs, and `08_admin_cms.sql` for the staff CMS): `public_*` for the public site, `staff_profile` / `admin_*` for staff, each checking `has_permission` against the Roles matrix; errors raise `PTxxx` so they reach `onError` as an `IApiError` with that status (`callRpc`, which also drops JSON nulls so optional fields stay `undefined`). Ids are UUID strings. Two Supabase clients with separate sessions: `staffClient()` and `registrantClient()`; each only takes a sign-in link that lands on its own page. Receipts upload to the private `payment-proofs` bucket (`incoming/…`) before the payment is sent (`receiptPath`); staff see them through signed links. Stored image paths (`bucket/file`) become public URLs in `supabasePublicApi.getSite`. Change the database by adding a new numbered SQL file in `supabase/`, not by editing one that has already been run.

**Current event.** Every admin screen is scoped to one event, picked in the header's event selector (`useEventStore`; `useCurrentEventHook` defaults to the live event). Pass its id in requests and query keys. The axios client (`src/utils/http.utils.ts`) adds the bearer token and rejects with the API's error body — use `getApiErrorMessage` (`src/utils/error.utils.ts`) to show it. QueryClient: `retry: false`, `staleTime` 60 s, `gcTime` 5 s.

**State:** Zustand stores must use `create` from `src/store/common/reset.store.ts` (not `zustand`) so `resetAllStores()` clears them on logout; `theme.store.ts` deliberately does not.

**Theme:** the admin design — maroon `#5B1E31` on slate greys, Inter, 8 px controls / 12 px cards, gold `#C9962B` only in the woven line (`WovenLine`). Brand colour, light palette and component tokens in `src/store/common/theme.store.ts` (light-only colours sit behind `isDarkMode`); dark mode persisted as localStorage `mode`. Styles are vanilla-extract `*.css.ts` using CSS vars from `src/styles/common/vars.css.ts`, filled from the Ant Design token by `themeTokenVars(token)` — spread on the page root and on anything portalled (modals, drawers, popovers, dropdowns). Avoid hard-coded colours. Status uses `StatusPill` (diamond + word + colour, never colour alone).

**Layout:** `ProtectedLayout` — full-width top bar (brand, event selector, global search with Ctrl/⌘K, notifications, user menu with dark mode and log out) over the woven line; a 216 px section rail on wide screens, icons only at `md`, a drawer on small screens (`useWindowSize`). Pages draw their own title with `PageHeader`.

## Must not change

- `import "@ant-design/v5-patch-for-react-19"` in `src/main.tsx` — Ant Design 5 needs it under React 19.
- `eslint.config.js` uses `reactHooks.configs["recommended-latest"]`; eslint-plugin-react-hooks 5.x has no `configs.flat`.

## Conventions

- Dotted role suffixes: `*.hook.ts`, `*.store.ts`, `*.model.ts`, `*.enum.ts`, `*.routes.ts`/`*.route.ts`, `*.services.ts`, `*.utils.ts`, `*.css.ts`, `*.request.ts`, `*.response.ts`.
- Logic in co-located hooks; components stay presentational.
- Comments explain why, not what.
