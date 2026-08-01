# Muslim Medics Southampton — app

A static, dependency-free mobile web app (no framework, no build step) plus a
Supabase + Netlify Functions backend for the question bank, live session
polling, and the anonymous welfare inbox.

It's fully interactive with **zero configuration**: every read falls back to
built-in demo data (`js/demo-data.js`) when no backend is connected, so you
can open `index.html` and click through Home, Events, Learn, Welfare and
Committee immediately. Wiring up Supabase (below) upgrades it from demo to
real persistence — content edits, RSVPs, quiz attempts, live votes and
welfare submissions/replies all become durable and shared across devices.

## Local preview

Any static file server works, e.g.:

```
cd app
python3 -m http.server 8080
```

Then open `http://localhost:8080`. Without Netlify Functions running, the
welfare "Send anonymously" flow and the committee inbox sign-in will fall
back to local-only demo behaviour (clearly marked in the UI) — use the
Netlify CLI (`netlify dev`, run from this folder) to exercise the functions
locally too.

## Deploying

This needs **Netlify Functions**, so it has to be deployed via a connected
git repo or the Netlify CLI (`netlify deploy`) — not a plain drag-and-drop of
static files, which would skip the `netlify/functions` folder and leave the
site running in demo mode only.

1. Point a new Netlify site at this `app/` directory (base directory =
   `app`, no build command, publish directory = `.`).
2. Set the site's environment variables (Site settings → Environment
   variables):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY` — safe to expose; RLS in `supabase/schema.sql`
     controls what it can actually do
   - `SUPABASE_SERVICE_ROLE_KEY` — **never** expose this to the browser; it's
     only read inside `netlify/functions/*.js`
3. Deploy.

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the SQL editor and run `supabase/schema.sql` once. It creates every
   table, the RLS policies that make the anonymous welfare flow actually
   anonymous, and seeds the same demo content the frontend falls back to.
3. Copy the project URL and the `anon` / `service_role` keys into the
   Netlify env vars above (Project Settings → API).
4. **Committee accounts are invite-only by design** (no self-signup):
   - In Supabase Auth, create a user for each committee admin (email +
     password, or send them a magic-link invite).
   - Insert a matching row so they're recognised as an admin, not just any
     signed-in user:
     ```sql
     insert into committee_admins (user_id, name)
     values ('<their auth.users id>', 'Their Name');
     ```
   - They can now sign in from the Welfare → Committee inbox tab.

## Why it's split this way

- **Public, low-stakes reads/writes** (subjects, questions, events, RSVPs,
  attempts, live polls/votes/reactions, committee directory) go straight
  from the browser to Supabase using the anon key. `supabase/schema.sql`'s
  RLS policies are what actually keep this safe — see the policy comments
  there.
- **Welfare submissions** have *no* client-facing RLS policy at all — not
  even read access to your own submission by anything other than its code.
  The only way in or out is through `netlify/functions/welfare-submit.js`
  and `welfare-lookup.js`, which use the service-role key. A submission
  never carries a user id, device id or IP, so even the database owner can't
  trace one back to a sender.
- **The committee inbox** is auth-gated: `netlify/functions/_auth.js`
  verifies the caller's Supabase session *and* that they're a row in
  `committee_admins` before `admin-submissions.js` / `admin-reply.js` will
  touch welfare data.
- **Live polling** uses Supabase Realtime (`js/api.js`'s
  `subscribeLiveVotes`) so vote bars update for everyone in a session
  without a custom WebSocket server or a polling loop.

## Structure

```
app/
  index.html            entry point
  css/styles.css         design tokens + components
  js/
    app.js                state, rendering, event handling
    api.js                Supabase + Netlify Function calls, with demo fallback
    demo-data.js           fallback content, mirrors schema.sql's seed data
  netlify/functions/
    config.js              hands the browser its public Supabase URL/anon key
    welfare-submit.js       POST — create an anonymous submission, returns a code
    welfare-lookup.js       GET  — look up a submission (and any reply) by code
    admin-submissions.js    GET  — full inbox, committee-admin only
    admin-reply.js          POST — reply to a submission, committee-admin only
    _supabase.js, _auth.js  shared service-role client + admin-auth helper
  supabase/schema.sql     tables, RLS policies, seed data
```
