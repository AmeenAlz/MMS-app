-- Muslim Medics Southampton — Supabase schema
--
-- Run this once against a fresh Supabase project (SQL editor, or `supabase db push`
-- with this file as a migration). Safe to re-run only after dropping the tables —
-- it does not use `if not exists` guards on purpose, so a re-run surfaces mistakes
-- instead of silently skipping them.

-- ─────────────────────────────────────────────────────────────
-- Question bank
-- ─────────────────────────────────────────────────────────────
create table subjects (
  id text primary key,
  name text not null,
  description text not null,
  sort_order int not null default 0
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  subject_id text not null references subjects(id) on delete cascade,
  text text not null,
  options jsonb not null,        -- array of option strings
  correct_index int not null,
  explanation text,
  sort_order int not null default 0
);

create table attempts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,         -- anonymous per-device id (localStorage uuid), not a real account
  question_id uuid not null references questions(id) on delete cascade,
  selected_index int not null,
  correct boolean not null,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Events & RSVPs
-- ─────────────────────────────────────────────────────────────
create table events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  tag text not null,
  tag_key text not null default 'neutral',   -- 'accent' | 'neutral'
  date_label text not null,                  -- e.g. "Wed 6 Aug" (display string, kept simple like the prototype)
  time_label text not null,                  -- e.g. "6:00–8:00pm"
  location text not null,
  description text not null,
  seed_attendees int not null default 0,     -- baseline "going" count before real RSVPs
  sort_order int not null default 0
);

create table rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  user_id text not null,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- attendees = seed count + real RSVPs, computed for the client in one read
create view event_summary
  with (security_invoker = true) as
select
  e.*,
  e.seed_attendees + coalesce(r.cnt, 0) as attendees
from events e
left join (
  select event_id, count(*) as cnt from rsvps group by event_id
) r on r.event_id = e.id;

-- ─────────────────────────────────────────────────────────────
-- Live session (realtime polling + reactions)
-- ─────────────────────────────────────────────────────────────
create table live_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  instructor text not null,
  status text not null default 'scheduled',  -- scheduled | live | ended
  created_at timestamptz not null default now()
);

create table live_polls (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references live_sessions(id) on delete cascade,
  question text not null,
  options jsonb not null,        -- array of {key, label}
  created_at timestamptz not null default now()
);

create table live_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references live_polls(id) on delete cascade,
  user_id text not null,         -- same anonymous per-device id as attempts/rsvps
  option_key text not null,
  created_at timestamptz not null default now(),
  unique (poll_id, user_id)      -- one vote per user per poll
);

create table live_reactions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references live_sessions(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Committee
-- ─────────────────────────────────────────────────────────────
create table committee_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  year text not null,
  initials text not null,
  email text,
  sort_order int not null default 0
);

-- Invite-only: rows are added by an existing admin (Supabase dashboard or SQL),
-- never via self-signup. Netlify Functions check this table to authorize the
-- welfare inbox — see netlify/functions/_auth.js.
create table committee_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null
);

-- ─────────────────────────────────────────────────────────────
-- Welfare — anonymous two-way
-- ─────────────────────────────────────────────────────────────
create table welfare_submissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,     -- the only credential a student holds to check a reply
  category text not null,
  message text not null,
  status text not null default 'pending',    -- pending | replied
  reply text,
  created_at timestamptz not null default now(),
  replied_at timestamptz
);
-- Deliberately no user_id / device_id / ip column: a submission cannot be
-- traced back to the sender by anyone, including committee admins.

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────
alter table subjects enable row level security;
alter table questions enable row level security;
alter table attempts enable row level security;
alter table events enable row level security;
alter table rsvps enable row level security;
alter table live_sessions enable row level security;
alter table live_polls enable row level security;
alter table live_votes enable row level security;
alter table live_reactions enable row level security;
alter table committee_members enable row level security;
alter table committee_admins enable row level security;
alter table welfare_submissions enable row level security;

-- Public read-only content — served straight to the browser with the anon key.
create policy "public read subjects" on subjects for select using (true);
create policy "public read questions" on questions for select using (true);
create policy "public read events" on events for select using (true);
create policy "public read live_sessions" on live_sessions for select using (true);
create policy "public read live_polls" on live_polls for select using (true);
create policy "public read committee_members" on committee_members for select using (true);

-- Anonymous-friendly writes for the low-stakes interactions. Nothing here
-- reveals identity beyond the per-device id already visible to the writer.
create policy "anyone inserts attempts" on attempts for insert with check (true);
create policy "anyone inserts an rsvp" on rsvps for insert with check (true);
create policy "anyone reads rsvps" on rsvps for select using (true);
create policy "anyone cancels their rsvp" on rsvps for delete using (true);
create policy "anyone reads votes" on live_votes for select using (true);
create policy "anyone casts a vote" on live_votes for insert with check (true);
create policy "anyone reads reactions" on live_reactions for select using (true);
create policy "anyone adds a reaction" on live_reactions for insert with check (true);

-- welfare_submissions and committee_admins: NO policies defined below, so RLS
-- default-denies every client request (anon and authenticated alike). The
-- only access path is the service-role key inside Netlify Functions — see
-- netlify/functions/welfare-submit.js, welfare-lookup.js, admin-submissions.js
-- and admin-reply.js. This is what keeps a submission from being fetchable by
-- anything other than its one-time code or an authorized committee admin.

-- ─────────────────────────────────────────────────────────────
-- Seed data — mirrors the design prototype's mock content so the app has
-- something to show immediately after this file is run.
-- ─────────────────────────────────────────────────────────────
insert into subjects (id, name, description, sort_order) values
  ('cardio', 'Cardiology', 'ECGs, murmurs & acute coronary syndromes', 1),
  ('anatomy', 'Anatomy', 'Upper limb, thorax & neuroanatomy', 2),
  ('pharm', 'Pharmacology', 'Mechanisms, interactions & prescribing', 3);

insert into questions (subject_id, text, options, correct_index, sort_order) values
  ('cardio', 'A 58-year-old presents with crushing central chest pain radiating to the jaw. First-line investigation?',
    '["12-lead ECG","Chest X-ray","Full blood count","Abdominal ultrasound"]', 0, 1),
  ('cardio', 'Which finding is classic for pericarditis on ECG?',
    '["ST depression in V1–V4","Saddle-shaped ST elevation","Delta wave","Prolonged QT"]', 1, 2),
  ('cardio', 'First-line drug for symptom relief in stable angina?',
    '["GTN spray","Warfarin","Metformin","Salbutamol"]', 0, 3),
  ('anatomy', 'The brachial plexus is formed by the ventral rami of which spinal nerves?',
    '["C1–C4","C5–T1","T1–T4","L1–L4"]', 1, 1),
  ('anatomy', 'Which nerve is most at risk in a mid-shaft humeral fracture?',
    '["Median nerve","Ulnar nerve","Radial nerve","Axillary nerve"]', 2, 2),
  ('anatomy', 'The diaphragm is innervated primarily by which nerve?',
    '["Vagus nerve","Phrenic nerve","Intercostal nerve","Recurrent laryngeal nerve"]', 1, 3),
  ('pharm', 'Which drug class commonly causes a dry cough as a side effect?',
    '["Beta blockers","ACE inhibitors","Statins","Calcium channel blockers"]', 1, 1),
  ('pharm', 'Warfarin''s anticoagulant effect is reversed by?',
    '["Vitamin K","Protamine sulfate","Naloxone","Flumazenil"]', 0, 2),
  ('pharm', 'Which antibiotic class carries cross-reactivity risk with penicillin allergy?',
    '["Macrolides","Tetracyclines","Cephalosporins","Aminoglycosides"]', 2, 3);

insert into events (title, tag, tag_key, date_label, time_label, location, description, seed_attendees, sort_order) values
  ('Clinical Skills Workshop: Suturing', 'Workshop', 'accent', 'Wed 6 Aug', '6:00–8:00pm', 'Building 85, Skills Lab',
    'Hands-on suturing practice in small groups with qualified tutors. Gloves and suture kits provided — just bring yourself and steady hands.', 34, 1),
  ('Welfare & Wellbeing Social', 'Social', 'neutral', 'Fri 15 Aug', '5:30pm', 'Students'' Union',
    'An evening to unwind before results season — refreshments, board games and a chance to meet the welfare team informally.', 52, 2),
  ('Guest Talk: A Day in A&E', 'Talk', 'accent', 'Tue 26 Aug', '7:00pm', 'Online (Zoom)',
    'An A&E registrar walks through a typical shift, career path into emergency medicine, and takes audience questions.', 19, 3);

insert into committee_members (name, role, year, initials, sort_order) values
  ('Yusuf Ahmed', 'President', 'Year 4 Medicine', 'YA', 1),
  ('Maryam Khatun', 'Vice President', 'Year 3 Medicine', 'MK', 2),
  ('Aisha Begum', 'Welfare Officer', 'Year 2 Medicine', 'AB', 3),
  ('Bilal Hussain', 'Events Officer', 'Year 3 Medicine', 'BH', 4),
  ('Fatima Iqbal', 'Academic Officer', 'Year 5 Medicine', 'FI', 5),
  ('Omar Farooq', 'Treasurer', 'Year 1 Medicine', 'OF', 6);

-- One live session with an open poll, ready to demo immediately after setup.
with s as (
  insert into live_sessions (title, instructor, status)
  values ('Approach to Chest Pain', 'Dr. S. Hussain · Cardiology', 'live')
  returning id
)
insert into live_polls (session_id, question, options)
select id, 'Which investigation would you request first?',
  '[{"key":"ecg","label":"12-lead ECG"},{"key":"trop","label":"Troponin"},{"key":"cxr","label":"Chest X-ray"},{"key":"echo","label":"Echocardiogram"}]'
from s;
