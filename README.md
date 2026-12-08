# 🎁 Secret Santa

A mobile-first Secret Santa app for family and friends. Everyone installs it on their phone from the browser, joins a group with a 6-character code, writes a wishlist, and gets a private draw. Nobody (not even the host) can see who drew whom.

**Stack:** React 19 · Vite · Tailwind CSS v4 · Supabase (Postgres, Auth, Row Level Security, Realtime) · PWA · Vercel

## Why it's interesting

- **Privacy enforced by the database, not the app.** Row Level Security policies mean each person can only read their own pairing. The draw runs inside Postgres and returns nothing, so the host never sees the results.
- **Constraint-aware draw.** Nobody draws themselves, and "keep apart" rules (couples, siblings) are respected.
- **Anonymous chat.** Messages store the sender's *role* (santa/giftee), not their id, so a message can't reveal who the Santa is.
- **Tested.** `npm run test:db` runs 29 checks against a real Postgres engine (PGlite), including deliberate attempts to break the privacy rules.

## Status

| Phase | Scope | Status |
|---|---|---|
| 0 | Project setup, database + security rules, email-code sign-in, create/join group | ✅ Done |
| 1 | Wishlists, draw rules, the draw, gift-box reveal, member/host home, 2-step delete, name + PIN sign-in | ⏳ Next |
| 2 | Anonymous chat, gift tracker, countdown + festive touches | |
| 3 | Big reveal, reminders, polish | |

---

## Setup (about 15 minutes)

### 1. Install and run locally
```bash
npm install
cp .env.example .env     # on Windows: copy .env.example .env
npm run dev
```

### 2. Create the Supabase project
1. Go to [supabase.com](https://supabase.com), create a free project (region: **Singapore**).
2. **SQL Editor → New query** → paste all of `supabase/schema.sql` → **Run**. You should see "Success. No rows returned".
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key into your `.env`.

### 3. Make sign-in emails send a 6-digit code
By default Supabase emails a *link*. We want a *code* (easier on phones):
1. **Authentication → Emails → Templates → Magic Link**
2. Replace the body with:
   ```html
   <h2>Your Secret Santa code</h2>
   <p>Enter this code in the app:</p>
   <h1 style="letter-spacing:6px">{{ .Token }}</h1>
   <p>It expires in 1 hour.</p>
   ```
3. Save. Restart `npm run dev` and sign in with your email.

> Supabase's built-in email is limited to a few emails per hour (fine for testing). Before inviting the whole family, set up a free SMTP sender (e.g. Resend) under **Authentication → Emails → SMTP Settings**.

### 4. Deploy to Vercel
1. Push this folder to a new GitHub repo.
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repo.
3. Add the two environment variables from your `.env` → **Deploy**.
4. In Supabase → **Authentication → URL Configuration**, set **Site URL** to your Vercel URL.

### 5. Install on a phone
- **iPhone (Safari):** Share → *Add to Home Screen*
- **Android (Chrome):** ⋮ menu → *Install app*

---

## Project structure
```
supabase/
  schema.sql            # tables, privacy rules (RLS), draw + other functions
  tests/db.test.mjs     # 29 privacy & draw tests (npm run test:db)
src/
  lib/supabase.js       # connects to Supabase, friendly error messages
  context/AuthContext   # who is signed in, shared with every screen
  components/ui.jsx     # Button, Field, Screen… (the Cozy design system)
  pages/                # one file per screen
  index.css             # Cozy colours + fonts (Tailwind theme)
```
