# Muslim Medics Southampton App

_Started 2026-08-01 19:47 UTC_

---

## User

Design a mobile app for Muslim Medics Southampton, a student society

## Assistant

_[tool: questions_v2]_

## User

Questions answered:
- audience: Medical/healthcare students in the society
- purpose: Other, Resources (study circles, mentorship, welfare support), Committee directory / contact, Event listings & RSVPs (talks, socials, charity drives), MCQ Question Bank + Live Lesson Engagement + a two way anonymous help form where the user can submit anonymously their welfare and an admin can respond privately 
- scope: A tight core flow (4-6 screens)
- tone: Warm & community-driven
- platform: iOS

## Assistant

_[tool: list_files]_

_[tool: list_files]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: list_files]_

_[tool: copy_starter_component]_

_[tool: read_file]_

_[tool: dc_write]_

_[tool: ready_for_verification]_

Built the Muslim Medics Southampton app as an interactive iOS prototype in the Classical editorial system: Home, Events (with RSVP + detail sheet), Learn (MCQ question bank with scoring + live-session polling), Welfare (anonymous submit/reply two-way flow), and Committee directory. Awaiting verifier feedback.

## User

how would the backend of the question bank, live session and welfare work

## Assistant

Here's how I'd wire up the real backend for each:

**Question Bank**
- Data model: `Subject {id, name, desc}`, `Question {id, subjectId, text, options[], correctIndex, explanation}`, `Attempt {id, userId, questionId, selectedIndex, correct, timestamp}`.
- Content managed by committee/academic officer via a simple CMS or spreadsheet-to-DB import (question authoring isn't a dev task, shouldn't need a deploy).
- Endpoints: `GET /subjects`, `GET /subjects/:id/questions`, `POST /attempts` (log answer), `GET /users/:id/stats` (score history, streaks, weak topics) — derived from Attempt rows, not stored redundantly.

**Live Session**
- Needs realtime, not request/response: WebSocket or a managed pub/sub (Pusher/Ably/Supabase Realtime/Firebase) channel per session.
- Model: `Session {id, title, instructorName, status: scheduled|live|ended}`, `Poll {id, sessionId, question, options[]}`, `Vote {id, pollId, userId, optionKey}` — one vote per user per poll enforced by a unique constraint on `(pollId, userId)`.
- Committee triggers "go live" and pushes new polls from an admin console; the app subscribes to the session channel and gets vote-count updates pushed live rather than polling.
- Reaction counter is just an incrementing counter broadcast on the same channel (or throttled/batched server-side to avoid a write per tap).

**Welfare (anonymous two-way)**
- The core requirement is anonymity with a return channel — that's the tricky part:
  - On submit, generate a random reference code server-side and store `Submission {id, code, category, message, status, reply, createdAt}` with **no user ID, device ID, or IP linked to it** in the row itself.
  - The code is the only credential to retrieve a reply — shown once to the student and never logged elsewhere (so the app should nudge them to screenshot/save it).
  - Committee inbox: `GET /admin/submissions` (auth-gated to welfare officer role), `POST /admin/submissions/:id/reply`.
  - Student checks a reply via `GET /submissions/:code` (rate-limited, code acts like a bearer token).
- Auth: committee-side needs real role-based auth (e.g. university SSO or invite-only accounts) since replies touch sensitive welfare content; student-side can stay anonymous/no-login for submission and lookup-by-code.
- Data handling: given this is welfare/mental-health content, it's worth flagging to a real backend engineer — encryption at rest, retention/deletion policy, and no analytics/crash-reporting tools capturing message contents.

Happy to sketch a lightweight schema doc or API spec if useful — just say the word.

## User

The top part of the page where it says the name date and muslim medics is too high and obscured by the island

## Assistant

_[tool: dc_html_str_replace]_

Also nudged the event-detail sheet overlay isn't affected since it's a bottom sheet, fine as-is.

_[tool: ready_for_verification]_

Fixed — content now clears the Dynamic Island. (The adherence warning is expected: Classical ships as CSS tokens/classes, not a JS component bundle, so per DC rules I inlined its exact values rather than linking a stylesheet.)

## User

How do I make this with netlify?

## Assistant

_[tool: read_skill_prompt]_

To deploy this on Netlify, I'll export it as a self-contained HTML file, then you drag-and-drop it onto Netlify (no build step needed since it's a static file).

_[tool: str_replace_edit]_

_[tool: read_file]_

_[tool: super_inline_html]_

_[tool: show_html]_

_[tool: get_webview_logs]_

File exported and verified clean (no console errors).

_[tool: present_fs_item_for_download]_

To deploy: rename the downloaded file to `index.html`, then drag that single file onto Netlify's "Add new site → Deploy manually" drop zone — it'll go live instantly, no build config needed.

## User

what about backend

## Assistant

Netlify itself only hosts the static frontend. For the backend pieces I described earlier (question bank data, live polling, anonymous welfare inbox), you'd add:

- **Netlify Functions** (serverless, deploys alongside the site) for the API endpoints — `POST /attempts`, `POST /submissions`, `POST /admin/submissions/:id/reply`, etc.
- **A database** — Supabase or Neon/Postgres are the easiest pairings with Netlify Functions; Supabase also gives you Realtime out of the box, which covers the live-session polling/vote-broadcast needs without standing up your own WebSocket server.
- **Auth** — Supabase Auth (or Netlify Identity) for committee/admin login, gating the welfare inbox and reply endpoints.

So the shape is: Netlify hosts the app + functions, Supabase holds the data and handles realtime + auth. That combo needs no separate server to manage. I can scaffold the actual function/schema code if you want to move on this.

