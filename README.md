# 🎁 Secret Santa

A mobile-first Secret Santa app for family and friends. Everyone opens it on their phone, adds it to their home screen, joins a group with a 6-character code, writes a wishlist and gets a private draw. **Nobody, not even the host, can see who drew whom.**

**Live:** https://secret-santa-rose-kappa.vercel.app

**Stack:** React 19 · Vite · Tailwind CSS v4 · Supabase (Postgres, Auth, Row Level Security, Realtime) · PWA · Vercel

## Features

| For everyone | For the host |
|---|---|
| Sign in with **name + 6-digit PIN** (no email needed) or an **email link** | Create a group with budget, draw date and exchange date, then **edit them any time** from the group home |
| Join with a code or a share link (`/join/XMS7K2`) | Invite via the phone's share sheet (WhatsApp, Telegram…) |
| Wishlist with links, notes, **tap-to-rate 1–5 ⭐** (most-wanted first) and a "please don't get me" list | **Draw rules**: keep couples/siblings apart |
| **Gift-box unwrap reveal** with confetti | **Draw names** (server-side, results hidden even from the host) |
| **Anonymous chat**: ask your giftee questions; your Santa can ask you | Progress: "6 of 10 gifts ready" (totals only) |
| Gift tracker: Not yet → Bought → Wrapped → Ready | Redo the draw if someone joins late |
| Countdown, reminders, snowfall and a music-box jingle (both toggleable) | **Big reveal**: unlock "who was my Santa" on exchange day |
| Works offline-ish and installs like an app (PWA) | **2-step delete**: warning screen, then type the group's name |

## Why it's interesting (the engineering bits)

- **Privacy enforced by the database, not the app.** Row Level Security (RLS) policies mean each person can only read their *own* pairing. The draw runs inside Postgres (`run_draw`) and returns nothing, so the host never receives the results, even through the API.
- **Anonymous by design.** Chat messages store the sender's *role* (`santa`/`giftee`), never their user id. A giftee finds their Santa's thread through a function that returns only the thread id.
- **Constraint-aware draw.** A random shuffle that rejects self-matches and "keep apart" pairs, retried until valid. It gives a clear error if the rules make a draw impossible.
- **Column-level permissions.** Even the host can't change a group's status or who drew whom directly. Those changes only happen through checked server functions.
- **Tested.** `npm run test:db` runs 35 checks on a real Postgres engine (PGlite), including deliberate attempts to break the privacy rules. The app was also tested end to end (sign-up → join → wishlist → draw → reveal → chat → big reveal → delete) against the live site with Playwright, including a layout audit of 25 screens at two phone sizes and four laptop sizes (mouse-wheel scrolling) that checks every button can be reached and isn't hidden behind the bottom menu.
- **Accessible, friendly UI.** 17px base text, 44px+ tap targets, real buttons and labels, "reduce motion" respected, plain-English wording for older relatives.

## Project structure
```
supabase/
  schema.sql            # tables, RLS privacy rules, draw + other server functions
  migrations/           # changes to an existing database (e.g. 002: 3→5 star ratings)
  tests/db.test.mjs     # 35 privacy, draw & permission tests (npm run test:db)
src/
  config.js             # Supabase URL + publishable key (public by design)
  lib/                  # Supabase client, helpers
  context/              # Auth, Group (loads one group's data), Toasts
  components/           # Cozy design system: Button, Field, Sheet, nav, snow, confetti
  hooks/useUnread.js    # unread message counts (realtime)
  pages/                # sign-in, home, create/join
  pages/group/          # group home (member + host views), wishlists, chat, host tools, reveal
```

## Run it yourself

```bash
npm install
npm run dev        # http://localhost:5173
npm run test:db    # database privacy tests
npm run build      # production build in dist/
```

To use your own Supabase project: create one, run `supabase/schema.sql` in the SQL Editor, turn **off** "Confirm email" (Authentication → Sign In / Providers, needed for name + PIN accounts), then put your URL and publishable key in a `.env` file:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

### Deploying
The repo is connected to Vercel: every commit to `main` builds (`npm run build`, settings in `vercel.json`) and goes live automatically. Add the site's URL in Supabase → Authentication → URL Configuration so email sign-in links come back to it.

## Fix log (bugs found in testing)
- **Content hidden behind the bottom menu.** A custom, unlayered `.safe-bottom` CSS rule beat Tailwind's `pb-28` utility (unlayered CSS wins over `@layer utilities`). Fixed with nav-aware padding on `<Screen withNav>`, plus pop-ups rendered in a portal above the menu.
- **Browsers stuck on an old version (blank page).** Setting `build.assetsDir: ''` made vite-plugin-pwa treat *every* file as fingerprinted (`dontCacheBustURLsMatching` became `^`), so `index.html` was precached with `revision: null` and never refreshed. Old pages then asked for JS files that no longer existed, and the catch-all SPA rewrite answered with HTML, so they went blank. Fixed by restoring the default `assets/` folder, auto-update with `registerSW` (hourly and on reopen), a rewrite that only catches extension-less paths (missing files now 404), and tiny rescue scripts under the old bundle names (`public/index-*.js`) that pull the new version and reload. Verified by recreating the stuck state in a persistent browser profile and watching it recover.
- **Message bars blocking taps** on small phones for a few seconds: toasts without an action now use `pointer-events: none`.

Every fix is checked with a Playwright layout audit: 25 screens × 2 phone sizes, and × 4 laptop sizes using real mouse-wheel scrolling. On each screen, every button must be reachable and uncovered, and the page must scroll to the bottom.

## Known limits / next steps
- Supabase's built-in email sender only allows a few emails per hour. For many email sign-ins, add a free SMTP sender (e.g. Resend), which also allows a 6-digit-code email template.
- Reminders are in-app. Push notifications (Web Push) would be a good next feature.
- Stretch ideas: AI gift suggestions from a wishlist, photo wall for exchange day.

## Installing on a phone
- **iPhone (Safari):** Share → *Add to Home Screen*
- **Android (Chrome):** ⋮ menu → *Install app*
