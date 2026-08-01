// Talks to Supabase directly (for the openly-readable/writable tables — see
// the RLS policies in supabase/schema.sql) and to the Netlify Functions for
// the two flows that need a service-role key: anonymous welfare submissions
// and the auth-gated committee inbox.
//
// Every read here falls back to demo-data.js if the backend isn't configured
// (no Supabase project wired up yet) or is briefly unreachable, so the app
// is always fully interactive — real persistence just isn't happening yet.

import { DEMO } from './demo-data.js';

const FN_BASE = '/.netlify/functions';

let configPromise = null;
async function getConfig() {
  if (!configPromise) {
    configPromise = (async () => {
      try {
        const res = await fetch(`${FN_BASE}/config`);
        if (!res.ok) throw new Error(`config fetch failed (${res.status})`);
        const cfg = await res.json();
        if (!cfg.configured) return { supabase: null };
        const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
        const supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
        return { supabase };
      } catch (e) {
        console.warn('[api] backend not reachable yet, using local demo data:', e.message);
        return { supabase: null };
      }
    })();
  }
  return configPromise;
}

export async function isBackendConfigured() {
  const { supabase } = await getConfig();
  return !!supabase;
}

export function getDeviceId() {
  let id = localStorage.getItem('mm_device_id');
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2);
    localStorage.setItem('mm_device_id', id);
  }
  return id;
}

async function callFunction(path, opts = {}) {
  const res = await fetch(`${FN_BASE}/${path}`, opts);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

// ───────────────────────── Events & RSVPs ─────────────────────────

export async function fetchEvents() {
  const { supabase } = await getConfig();
  if (!supabase) return DEMO.events.map((e) => ({ ...e }));
  try {
    const { data, error } = await supabase.from('event_summary').select('*').order('sort_order');
    if (error) throw error;
    return data.map((row) => ({
      id: row.id, title: row.title, tag: row.tag, tagKey: row.tag_key,
      date: row.date_label, time: row.time_label, location: row.location,
      desc: row.description, attendees: row.attendees,
    }));
  } catch (e) {
    console.warn('[api] events fetch failed, using demo data:', e.message);
    return DEMO.events.map((e) => ({ ...e }));
  }
}

function readMyRsvps() {
  try { return JSON.parse(localStorage.getItem('mm_rsvps') || '{}'); }
  catch { return {}; }
}

export function fetchMyRsvps() { return readMyRsvps(); }

export async function toggleRsvp(eventId, currentlyOn) {
  const { supabase } = await getConfig();
  if (supabase) {
    const userId = getDeviceId();
    try {
      if (currentlyOn) await supabase.from('rsvps').delete().eq('event_id', eventId).eq('user_id', userId);
      else await supabase.from('rsvps').insert({ event_id: eventId, user_id: userId });
    } catch (e) {
      console.warn('[api] rsvp sync failed, kept locally only:', e.message);
    }
  }
  const mine = readMyRsvps();
  if (currentlyOn) delete mine[eventId];
  else mine[eventId] = true;
  localStorage.setItem('mm_rsvps', JSON.stringify(mine));
  return mine;
}

// ───────────────────────── Question bank ─────────────────────────

export async function fetchSubjects() {
  const { supabase } = await getConfig();
  if (!supabase) return DEMO.subjects.map((s) => ({ ...s, questions: s.questions.map((q) => ({ ...q })) }));
  try {
    const { data: subjects, error: sErr } = await supabase
      .from('subjects').select('id,name,description,sort_order').order('sort_order');
    if (sErr) throw sErr;
    const { data: questions, error: qErr } = await supabase
      .from('questions').select('id,subject_id,text,options,correct_index,sort_order').order('sort_order');
    if (qErr) throw qErr;
    const bySubject = {};
    for (const q of questions) {
      (bySubject[q.subject_id] ||= []).push({ id: q.id, q: q.text, options: q.options, correct: q.correct_index });
    }
    return subjects.map((s) => ({ id: s.id, name: s.name, desc: s.description, questions: bySubject[s.id] || [] }));
  } catch (e) {
    console.warn('[api] subjects fetch failed, using demo data:', e.message);
    return DEMO.subjects.map((s) => ({ ...s, questions: s.questions.map((q) => ({ ...q })) }));
  }
}

export async function logAttempt(questionId, selectedIndex, correct) {
  if (!questionId) return; // demo questions have no durable id to log against
  const { supabase } = await getConfig();
  if (!supabase) return;
  try {
    await supabase.from('attempts').insert({
      user_id: getDeviceId(), question_id: questionId, selected_index: selectedIndex, correct,
    });
  } catch (e) {
    console.warn('[api] attempt log failed:', e.message);
  }
}

// ───────────────────────── Committee directory ─────────────────────────

export async function fetchCommittee() {
  const { supabase } = await getConfig();
  if (!supabase) return DEMO.committee.map((m) => ({ ...m }));
  try {
    const { data, error } = await supabase
      .from('committee_members').select('name,role,year,initials').order('sort_order');
    if (error) throw error;
    return data;
  } catch (e) {
    console.warn('[api] committee fetch failed, using demo data:', e.message);
    return DEMO.committee.map((m) => ({ ...m }));
  }
}

// ───────────────────────── Live session ─────────────────────────

function demoLiveState() {
  return {
    live: true,
    session: { id: 'demo', title: DEMO.live.title, instructor: DEMO.live.instructor },
    poll: { id: 'demo-poll', question: DEMO.live.question, options: DEMO.live.options },
    counts: { ...DEMO.live.votes },
    reactionCount: DEMO.live.reactionCount,
  };
}

export async function fetchLiveState() {
  const { supabase } = await getConfig();
  if (!supabase) return demoLiveState();
  try {
    const { data: session, error: sErr } = await supabase
      .from('live_sessions').select('id,title,instructor,status')
      .eq('status', 'live').order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (sErr) throw sErr;
    if (!session) return { live: false };

    const { data: poll } = await supabase
      .from('live_polls').select('id,question,options')
      .eq('session_id', session.id).order('created_at', { ascending: false }).limit(1).maybeSingle();

    let counts = {};
    if (poll) {
      const { data: votes } = await supabase.from('live_votes').select('option_key').eq('poll_id', poll.id);
      for (const v of votes || []) counts[v.option_key] = (counts[v.option_key] || 0) + 1;
    }
    const { count: reactionCount } = await supabase
      .from('live_reactions').select('id', { count: 'exact', head: true }).eq('session_id', session.id);

    return { live: true, session, poll, counts, reactionCount: reactionCount || 0 };
  } catch (e) {
    console.warn('[api] live state fetch failed, using demo data:', e.message);
    return demoLiveState();
  }
}

export function getMyLiveVote(pollId) {
  return localStorage.getItem(`mm_live_vote_${pollId}`);
}

// Marks the vote locally *synchronously* so the caller can re-render with
// the new "voted" state immediately, then syncs to the backend in the
// background — awaiting the network round-trip first would let the caller's
// very next render() run before localStorage reflects the vote.
export function castLiveVote(pollId, optionKey) {
  localStorage.setItem(`mm_live_vote_${pollId}`, optionKey);
  syncLiveVote(pollId, optionKey);
}

async function syncLiveVote(pollId, optionKey) {
  const { supabase } = await getConfig();
  if (!supabase || pollId === 'demo-poll') return;
  try {
    const { error } = await supabase
      .from('live_votes').insert({ poll_id: pollId, user_id: getDeviceId(), option_key: optionKey });
    if (error && error.code !== '23505') throw error;
  } catch (e) {
    console.warn('[api] vote sync failed, kept locally only:', e.message);
  }
}

export async function addLiveReaction(sessionId) {
  const { supabase } = await getConfig();
  if (supabase && sessionId !== 'demo') {
    try {
      await supabase.from('live_reactions').insert({ session_id: sessionId });
    } catch (e) {
      console.warn('[api] reaction sync failed:', e.message);
    }
  }
}

// Pushes vote-count updates to `onChange` as they land, so the poll bars move
// live for everyone in the session — no polling loop needed. Returns an
// unsubscribe function; a no-op when there's no realtime backend to attach to.
export function subscribeLiveVotes(pollId, onChange) {
  let unsub = () => {};
  (async () => {
    const { supabase } = await getConfig();
    if (!supabase || pollId === 'demo-poll') return;
    const channel = supabase
      .channel(`live-votes-${pollId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_votes', filter: `poll_id=eq.${pollId}` }, onChange)
      .subscribe();
    unsub = () => supabase.removeChannel(channel);
  })();
  return () => unsub();
}

// ───────────────────────── Welfare (anonymous two-way) ─────────────────────────

function readMySubmissions() {
  try { return JSON.parse(localStorage.getItem('mm_my_submissions') || '[]'); }
  catch { return []; }
}
function writeMySubmissions(list) {
  localStorage.setItem('mm_my_submissions', JSON.stringify(list));
}

export function getMySubmissions() { return readMySubmissions(); }

export async function submitWelfare(category, message) {
  const list = readMySubmissions();
  try {
    const { code } = await callFunction('welfare-submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, message }),
    });
    list.push({ code, category, status: 'pending', reply: '', createdAt: Date.now() });
    writeMySubmissions(list);
    return { code };
  } catch (e) {
    console.warn('[api] welfare backend unreachable, kept locally only (no committee will see this):', e.message);
    const code = 'MW-' + Math.floor(100 + Math.random() * 900);
    list.push({ code, category, status: 'pending', reply: '', createdAt: Date.now(), demo: true });
    writeMySubmissions(list);
    return { code, demo: true };
  }
}

// Refreshes each of this device's own submissions by looking its code back
// up — the only way anonymous replies can ever be retrieved.
export async function refreshMySubmissions() {
  const mine = readMySubmissions();
  const updated = await Promise.all(mine.map(async (sub) => {
    if (sub.demo) return sub;
    try {
      const fresh = await callFunction(`welfare-lookup?code=${encodeURIComponent(sub.code)}`);
      return { ...sub, status: fresh.status, reply: fresh.reply || '', category: fresh.category };
    } catch {
      return sub;
    }
  }));
  writeMySubmissions(updated);
  return updated;
}

// ───────────────────────── Committee inbox (auth-gated) ─────────────────────────

export async function committeeSignIn(email, password) {
  const { supabase } = await getConfig();
  if (!supabase) throw new Error('Connect a Supabase project to enable the committee inbox — see app/README.md.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function committeeSignOut() {
  const { supabase } = await getConfig();
  if (supabase) await supabase.auth.signOut();
}

export async function getCommitteeSession() {
  const { supabase } = await getConfig();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session || null;
}

export async function fetchAdminSubmissions(token) {
  return callFunction('admin-submissions', { headers: { Authorization: `Bearer ${token}` } });
}

export async function sendAdminReply(token, id, reply) {
  return callFunction('admin-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ id, reply }),
  });
}
