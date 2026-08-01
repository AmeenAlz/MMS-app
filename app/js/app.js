import * as api from './api.js';
import { DEMO } from './demo-data.js';

const screensEl = document.getElementById('screens');
const tabbarEl = document.getElementById('tabbar');
const sheetBackdrop = document.getElementById('event-sheet');
const sheetBody = document.getElementById('sheet-body');

const state = {
  tab: 'home',
  events: [],
  myRsvps: {},
  eventDetailId: null,

  subjects: [],
  learnMode: 'bank',
  quiz: { subjectId: null, index: 0, selected: null, score: 0, done: false },

  live: null,
  liveLoading: true,
  liveUnsub: null,

  welfareMode: 'ask',
  category: DEMO.categories[0],
  message: '',
  sent: false,
  lastCode: '',
  mySubmissions: [],

  committee: [],

  backendConfigured: false,
  inbox: {
    loading: false,
    session: null,
    authError: '',
    submissions: [],
    drafts: {},
  },
};

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// ───────────────────────── Home ─────────────────────────

function renderHome() {
  const next = state.events[0];
  const rest = state.events.slice(1);
  const todayLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return `
    <div class="screen-header">
      <div class="screen-kicker">Muslim Medics Southampton</div>
      <div class="screen-title">Assalamu alaikum</div>
      <div class="screen-sub">${esc(todayLabel)}</div>
    </div>

    ${next ? `
      <div class="pad-20">
        <div class="section-label">Next up</div>
        ${renderEventCard(next, { clickable: false })}
      </div>
    ` : ''}

    <div class="pad-16-20-24" style="padding-top:0;">
      <div class="section-label">Quick access</div>
      <div class="quick-grid">
        <button type="button" class="quick-tile" data-action="go-tab" data-tab="learn" data-mode="bank">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b68235" stroke-width="1.6"><path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 014 18.5v-13z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5v-13z"/></svg>
          <div class="quick-tile-title">Question Bank</div>
          <div class="quick-tile-sub">MCQ practice</div>
        </button>
        <button type="button" class="quick-tile" data-action="go-tab" data-tab="learn" data-mode="live">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b68235" stroke-width="1.6"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3.2M12 18.8V22M4.9 4.9l2.3 2.3M16.8 16.8l2.3 2.3M2 12h3.2M18.8 12H22M4.9 19.1l2.3-2.3M16.8 7.2l2.3-2.3"/></svg>
          <div class="quick-tile-title">Live Session</div>
          <div class="quick-tile-sub">Join &amp; vote</div>
        </button>
        <button type="button" class="quick-tile" data-action="go-tab" data-tab="welfare">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b68235" stroke-width="1.6"><path d="M12 20s-7-4.4-9.3-9C1 7.6 3 4 6.5 4c2 0 3.4 1.1 4.2 2.4C11.4 5.1 12.9 4 14.9 4 18.4 4 20.4 7.6 19.3 11 17 15.6 12 20 12 20z"/></svg>
          <div class="quick-tile-title">Welfare</div>
          <div class="quick-tile-sub">Ask, in confidence</div>
        </button>
        <button type="button" class="quick-tile" data-action="go-tab" data-tab="committee">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b68235" stroke-width="1.6"><circle cx="8.5" cy="8" r="3"/><circle cx="16" cy="9.5" r="2.3"/><path d="M2.5 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M14.8 14.5c2.6.3 4.7 2.2 4.7 5"/></svg>
          <div class="quick-tile-title">Committee</div>
          <div class="quick-tile-sub">Who's who</div>
        </button>
      </div>
    </div>

    ${rest.length ? `
      <div class="pad-8-20-24">
        <div class="section-label" style="margin-top:14px;">Also coming up</div>
        ${rest.map((ev) => `
          <button type="button" class="row-link" data-action="open-event" data-id="${esc(ev.id)}">
            <div class="row-title">${esc(ev.title)}</div>
            <div class="row-sub">${esc(ev.date)} · ${esc(ev.location)}</div>
          </button>
        `).join('')}
      </div>
    ` : ''}
  `;
}

// ───────────────────────── Events ─────────────────────────

function renderEventCard(ev, { clickable }) {
  const rsvped = !!state.myRsvps[ev.id];
  const tagClass = ev.tagKey === 'accent' ? 'accent' : 'neutral';
  const rsvpClass = rsvped ? 'accent-dark' : 'accent';
  const rsvpLabel = rsvped ? "You're going ✓" : 'RSVP';
  const openAttrs = clickable ? `data-action="open-event" data-id="${esc(ev.id)}"` : '';
  return `
    <div class="card ${clickable ? 'pressable' : ''}" ${openAttrs}>
      <div class="card-row-top">
        <span class="tag ${tagClass}">${esc(ev.tag)}</span>
        <span class="card-going">${esc(ev.attendees)} going</span>
      </div>
      <div class="card-title lg">${esc(ev.title)}</div>
      <div class="card-meta">${esc(ev.date)} · ${esc(ev.time)}</div>
      <div class="card-meta">${esc(ev.location)}</div>
      <button type="button" class="btn ${rsvpClass}" data-action="toggle-rsvp" data-id="${esc(ev.id)}" data-on="${rsvped ? '1' : '0'}">${rsvpLabel}</button>
    </div>
  `;
}

function renderEvents() {
  return `
    <div class="screen-header">
      <div class="screen-title md">Events</div>
      <div class="screen-sub tight">Talks, workshops &amp; socials</div>
    </div>
    <div class="pad-16-20-24 stack">
      ${state.events.map((ev) => renderEventCard(ev, { clickable: true })).join('')}
    </div>
  `;
}

function renderEventSheet() {
  const ev = state.eventDetailId != null ? state.events.find((e) => e.id === state.eventDetailId) : null;
  if (!ev) {
    sheetBackdrop.hidden = true;
    sheetBody.innerHTML = '';
    return;
  }
  const rsvped = !!state.myRsvps[ev.id];
  const tagClass = ev.tagKey === 'accent' ? 'accent' : 'neutral';
  const rsvpClass = rsvped ? 'accent-dark' : 'accent';
  const rsvpLabel = rsvped ? "You're going ✓" : 'RSVP';
  sheetBody.innerHTML = `
    <span class="tag ${tagClass}">${esc(ev.tag)}</span>
    <div class="card-title lg" style="font-size:22px;">${esc(ev.title)}</div>
    <div class="card-meta" style="margin-top:8px;">${esc(ev.date)} · ${esc(ev.time)}</div>
    <div class="card-meta">${esc(ev.location)}</div>
    <div style="font-size:13.5px;color:var(--color-text);line-height:1.55;margin-top:14px;">${esc(ev.desc)}</div>
    <div style="font-size:12px;color:var(--color-muted-55);margin-top:12px;">${esc(ev.attendees)} people going</div>
    <button type="button" class="btn ${rsvpClass}" data-action="toggle-rsvp" data-id="${esc(ev.id)}" data-on="${rsvped ? '1' : '0'}">${rsvpLabel}</button>
  `;
  sheetBackdrop.hidden = false;
}

// ───────────────────────── Learn ─────────────────────────

function renderQuiz() {
  const subject = state.subjects.find((s) => s.id === state.quiz.subjectId);
  if (!subject) return '';
  const q = state.quiz.done ? null : subject.questions[state.quiz.index];

  if (state.quiz.done) {
    return `
      <div class="pad-20">
        <button type="button" class="quiz-back" data-action="exit-quiz">&larr; ${esc(subject.name)}</button>
        <div class="quiz-result">
          <div class="quiz-score">Score: ${state.quiz.score} / ${subject.questions.length}</div>
          <div class="quiz-result-sub">Nicely done — keep the streak going.</div>
          <div class="quiz-result-actions">
            <button type="button" class="btn accent" data-action="retake-quiz">Retake</button>
            <button type="button" class="btn" data-action="exit-quiz">Back to subjects</button>
          </div>
        </div>
      </div>
    `;
  }

  const total = subject.questions.length;
  const pct = Math.round(((state.quiz.index + (state.quiz.selected != null ? 1 : 0)) / total) * 100);
  const selected = state.quiz.selected;
  const optionsHtml = q.options.map((text, idx) => {
    let cls = '';
    if (selected != null) {
      if (idx === q.correct) cls = 'correct';
      else if (idx === selected) cls = 'wrong';
    }
    const disabled = selected != null ? 'disabled' : '';
    return `<button type="button" class="quiz-option ${cls}" data-action="pick-answer" data-index="${idx}" ${disabled}>${esc(text)}</button>`;
  }).join('');
  const isLast = state.quiz.index === total - 1;

  return `
    <div class="pad-20">
      <button type="button" class="quiz-back" data-action="exit-quiz">&larr; ${esc(subject.name)}</button>
      <div class="quiz-progress-track"><div class="quiz-progress-fill" style="width:${pct}%;"></div></div>
      <div class="quiz-progress-label">Question ${state.quiz.index + 1} of ${total}</div>
      <div class="quiz-question">${esc(q.q)}</div>
      <div class="quiz-options">${optionsHtml}</div>
      ${selected != null ? `<button type="button" class="btn accent" data-action="quiz-next">${isLast ? 'See results' : 'Next question'}</button>` : ''}
    </div>
  `;
}

function renderSubjectList() {
  return `
    <div class="pad-16-20-24 stack tight">
      ${state.subjects.map((s) => `
        <button type="button" class="subject-tile" data-action="start-quiz" data-id="${esc(s.id)}">
          <div class="subject-name">${esc(s.name)}</div>
          <div class="subject-desc">${esc(s.desc)}</div>
          <div class="subject-count">${s.questions.length} questions</div>
        </button>
      `).join('')}
    </div>
  `;
}

function renderLive() {
  if (state.liveLoading) {
    return `<div class="pad-20"><div class="live-empty">Loading the live session…</div></div>`;
  }
  if (!state.live || !state.live.live) {
    return `<div class="pad-20"><div class="live-empty">No live session right now — check back when a talk goes live.</div></div>`;
  }
  const { session, poll, counts } = state.live;
  const myVote = api.getMyLiveVote(poll.id);
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 0;
  const optionsHtml = poll.options.map((o) => {
    const votes = counts[o.key] || 0;
    const pct = total ? Math.round((votes / total) * 100) : 0;
    const voted = myVote === o.key;
    const fillWidth = myVote ? `${pct}%` : '0%';
    const fillColor = myVote ? (voted ? 'rgba(182,130,53,0.22)' : 'rgba(32,31,29,0.06)') : 'transparent';
    return `
      <button type="button" class="live-option ${voted ? 'voted' : ''}" data-action="vote-live" data-key="${esc(o.key)}" ${myVote ? 'disabled' : ''}>
        <div class="live-option-fill" style="width:${fillWidth};background:${fillColor};"></div>
        <div class="live-option-row"><span>${esc(o.label)}</span><span>${myVote ? pct + '%' : ''}</span></div>
      </button>
    `;
  }).join('');

  return `
    <div class="pad-20">
      <div class="card">
        <div class="live-badge"><span class="live-dot"></span><span class="live-label">Live now</span></div>
        <div class="card-title lg">${esc(session.title)}</div>
        <div class="card-meta">${esc(session.instructor)}</div>
        <div class="live-poll-question">${esc(poll.question)}</div>
        <div class="live-options">${optionsHtml}</div>
        <div class="live-total">${total} responses</div>
        <div class="live-react-row">
          <button type="button" class="react-btn" data-action="react-live">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.4-9.3-9C1 7.6 3 4 6.5 4c2 0 3.4 1.1 4.2 2.4C11.4 5.1 12.9 4 14.9 4 18.4 4 20.4 7.6 19.3 11 17 15.6 12 20 12 20z"/></svg>
          </button>
          <span class="react-count">${state.live.reactionCount} reacting</span>
        </div>
      </div>
    </div>
  `;
}

function renderLearn() {
  const inner = state.learnMode === 'bank'
    ? (state.quiz.subjectId ? renderQuiz() : renderSubjectList())
    : renderLive();

  return `
    <div class="screen-header">
      <div class="screen-title md">Learn</div>
      <div class="seg">
        <button type="button" class="seg-opt ${state.learnMode === 'bank' ? 'is-active' : ''}" data-action="set-learn-mode" data-mode="bank">Question Bank</button>
        <button type="button" class="seg-opt ${state.learnMode === 'live' ? 'is-active' : ''}" data-action="set-learn-mode" data-mode="live">Live Session</button>
      </div>
    </div>
    ${inner}
  `;
}

// ───────────────────────── Welfare ─────────────────────────

function statusPill(status) {
  const label = status === 'replied' ? 'Replied' : 'Pending';
  const cls = status === 'replied' ? 'replied' : 'pending';
  return `<span class="status-pill ${cls}">${label}</span>`;
}

function renderAsk() {
  if (state.sent) {
    return `
      <div class="welfare-sent">
        <div class="welfare-sent-title">Received, in confidence</div>
        <div class="welfare-sent-body">Only the welfare officer can see this. Your reference is</div>
        <div class="welfare-code">${esc(state.lastCode)}</div>
        <div class="welfare-sent-note">Keep it — replies appear below under this code.</div>
        <button type="button" class="btn accent" data-action="new-submission">Submit another</button>
      </div>
      ${renderMySubmissions()}
    `;
  }

  const canSubmit = state.message.trim().length > 0;
  return `
    <div class="pad-18-20-8">
      <div class="welfare-intro">Share what's on your mind — this goes only to the welfare officer, never posted publicly, and you don't need to give your name.</div>
      <div class="section-label" style="margin:16px 0 8px;">Category</div>
      <div class="chip-row">
        ${DEMO.categories.map((cat) => `
          <button type="button" class="chip ${state.category === cat ? 'is-active' : ''}" data-action="set-category" data-cat="${esc(cat)}">${esc(cat)}</button>
        `).join('')}
      </div>
      <div class="section-label" style="margin:16px 0 8px;">Your message</div>
      <textarea class="field" id="welfare-message" placeholder="Take your time — write as much or as little as you'd like.">${esc(state.message)}</textarea>
      <button type="button" class="btn ${canSubmit ? 'accent' : ''}" id="welfare-submit-btn" data-action="submit-welfare" ${canSubmit ? '' : 'disabled'}>Send anonymously</button>
    </div>
    ${renderMySubmissions()}
  `;
}

function renderMySubmissions() {
  if (!state.mySubmissions.length) return '';
  return `
    <div class="pad-8-20-24">
      <div class="section-label" style="margin-top:14px;">Your submissions</div>
      ${state.mySubmissions.map((sub) => `
        <div class="submission-row">
          <div class="submission-row-top">
            <span class="submission-code">${esc(sub.code)}</span>
            ${statusPill(sub.status)}
          </div>
          <div class="submission-category">${esc(sub.category)}</div>
          ${sub.reply ? `<div class="reply-bubble">${esc(sub.reply)}</div>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

function renderInbox() {
  if (!state.backendConfigured) {
    return `
      <div class="pad-18-20-24">
        <div class="banner">Demo data — connect a Supabase project to enable the real, auth-gated committee inbox. See app/README.md.</div>
        <div class="stack tight" style="margin-top:14px;">
          ${DEMO.inboxSeed.map((sub) => `
            <div class="submission-card">
              <div class="submission-row-top">
                <span class="submission-code">${esc(sub.code)}</span>
                ${statusPill(sub.status)}
              </div>
              <div class="submission-category">${esc(sub.category)}</div>
              <div class="submission-message">${esc(sub.message)}</div>
              ${sub.reply ? `<div class="reply-bubble">${esc(sub.reply)}</div>` : '<div class="empty-note">Sign-in required to reply — demo only.</div>'}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (state.inbox.loading) {
    return `<div class="pad-18-20-24"><div class="empty-note">Loading…</div></div>`;
  }

  if (!state.inbox.session) {
    return `
      <div class="auth-gate">
        <div class="field-label">Committee email</div>
        <input type="email" id="auth-email" autocomplete="username" />
        <div class="field-label">Password</div>
        <input type="password" id="auth-password" autocomplete="current-password" />
        <button type="button" class="btn accent" data-action="committee-sign-in">Sign in</button>
        ${state.inbox.authError ? `<div class="auth-error">${esc(state.inbox.authError)}</div>` : ''}
        <div class="auth-hint">Committee accounts are invite-only. Ask the current welfare or academic officer to add you in Supabase — self-signup is intentionally disabled.</div>
      </div>
    `;
  }

  return `
    <div class="signed-in-row">
      <span class="signed-in-name">Signed in</span>
      <button type="button" class="link-btn" data-action="committee-sign-out">Sign out</button>
    </div>
    <div class="pad-18-20-24">
      <div class="inbox-note">Visible to committee only. Senders stay anonymous.</div>
      <div class="stack tight" style="margin-top:14px;">
        ${state.inbox.submissions.length ? state.inbox.submissions.map((sub) => `
          <div class="submission-card">
            <div class="submission-row-top">
              <span class="submission-code">${esc(sub.code)}</span>
              ${statusPill(sub.status)}
            </div>
            <div class="submission-category">${esc(sub.category)}</div>
            <div class="submission-message">${esc(sub.message)}</div>
            ${sub.status === 'pending' ? `
              <textarea class="field small" data-reply-id="${esc(sub.id)}" placeholder="Write a private reply…">${esc(state.inbox.drafts[sub.id] || '')}</textarea>
              <button type="button" class="reply-send" data-action="send-reply" data-id="${esc(sub.id)}">Send reply</button>
            ` : ''}
            ${sub.reply ? `<div class="reply-bubble">${esc(sub.reply)}</div>` : ''}
          </div>
        `).join('') : '<div class="empty-note">No submissions yet.</div>'}
      </div>
    </div>
  `;
}

function renderWelfare() {
  return `
    <div class="screen-header">
      <div class="screen-title md">Welfare</div>
      <div class="seg">
        <button type="button" class="seg-opt ${state.welfareMode === 'ask' ? 'is-active' : ''}" data-action="set-welfare-mode" data-mode="ask">Ask for help</button>
        <button type="button" class="seg-opt ${state.welfareMode === 'inbox' ? 'is-active' : ''}" data-action="set-welfare-mode" data-mode="inbox">Committee inbox</button>
      </div>
    </div>
    ${state.welfareMode === 'ask' ? renderAsk() : renderInbox()}
  `;
}

// ───────────────────────── Committee ─────────────────────────

function renderCommittee() {
  return `
    <div class="screen-header">
      <div class="screen-title md">Committee</div>
      <div class="screen-sub tight">2026/27 executive team</div>
    </div>
    <div class="pad-14-20-24">
      ${state.committee.map((m) => `
        <div class="member-row">
          <div class="member-avatar">${esc(m.initials)}</div>
          <div class="member-info">
            <div class="member-name">${esc(m.name)}</div>
            <div class="member-role">${esc(m.role)} · ${esc(m.year)}</div>
          </div>
          <div class="member-mail" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#605d5d" stroke-width="1.8"><path d="M3 5.5A1.5 1.5 0 014.5 4h15A1.5 1.5 0 0121 5.5v13a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5v-13z"/><path d="M4 6l8 6.5L20 6"/></svg>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// ───────────────────────── Root render ─────────────────────────

function render() {
  const renderers = { home: renderHome, events: renderEvents, learn: renderLearn, welfare: renderWelfare, committee: renderCommittee };
  screensEl.innerHTML = `<div class="screen is-active" data-screen="${state.tab}">${renderers[state.tab]()}</div>`;

  for (const btn of tabbarEl.querySelectorAll('.tab-btn')) {
    btn.classList.toggle('is-active', btn.dataset.tab === state.tab);
  }

  renderEventSheet();
}

// ───────────────────────── Actions ─────────────────────────

async function setTab(tab, opts = {}) {
  if (state.tab === 'learn' && tab !== 'learn' && state.liveUnsub) {
    state.liveUnsub();
    state.liveUnsub = null;
  }
  state.tab = tab;
  if (opts.mode && tab === 'learn') state.learnMode = opts.mode;
  render();
  if (tab === 'learn' && state.learnMode === 'live') loadLiveSession();
  if (tab === 'welfare' && state.welfareMode === 'inbox') loadInbox();
}

async function toggleRsvp(id) {
  const currentlyOn = !!state.myRsvps[id];
  state.myRsvps = await api.toggleRsvp(id, currentlyOn);
  // reflect the change in the seeded "going" counts we already have locally
  const ev = state.events.find((e) => e.id === id);
  if (ev) ev.attendees += currentlyOn ? -1 : 1;
  render();
}

function startQuiz(subjectId) {
  state.quiz = { subjectId, index: 0, selected: null, score: 0, done: false };
  render();
}

function pickAnswer(idx) {
  if (state.quiz.selected != null) return;
  const subject = state.subjects.find((s) => s.id === state.quiz.subjectId);
  const question = subject.questions[state.quiz.index];
  const correct = idx === question.correct;
  state.quiz.selected = idx;
  if (correct) state.quiz.score += 1;
  api.logAttempt(question.id, idx, correct);
  render();
}

function quizNext() {
  const subject = state.subjects.find((s) => s.id === state.quiz.subjectId);
  if (state.quiz.index + 1 < subject.questions.length) {
    state.quiz.index += 1;
    state.quiz.selected = null;
  } else {
    state.quiz.done = true;
  }
  render();
}

async function loadLiveSession() {
  if (state.liveUnsub) { state.liveUnsub(); state.liveUnsub = null; }
  state.liveLoading = true;
  render();
  state.live = await api.fetchLiveState();
  state.liveLoading = false;
  render();
  if (state.live?.live && state.live.poll) {
    state.liveUnsub = api.subscribeLiveVotes(state.live.poll.id, async () => {
      const fresh = await api.fetchLiveState();
      if (state.tab === 'learn' && state.learnMode === 'live') {
        state.live = fresh;
        render();
      }
    });
  }
}

function voteLive(key) {
  const poll = state.live.poll;
  if (api.getMyLiveVote(poll.id)) return;
  state.live.counts[key] = (state.live.counts[key] || 0) + 1;
  api.castLiveVote(poll.id, key);
  render();
}

async function reactLive() {
  state.live.reactionCount += 1;
  render();
  await api.addLiveReaction(state.live.session.id);
}

async function submitWelfare() {
  const message = state.message.trim();
  if (!message) return;
  const { code } = await api.submitWelfare(state.category, message);
  state.sent = true;
  state.lastCode = code;
  state.message = '';
  state.mySubmissions = api.getMySubmissions();
  render();
}

async function loadInbox() {
  state.backendConfigured = await api.isBackendConfigured();
  if (!state.backendConfigured) { render(); return; }

  state.inbox.loading = true;
  render();
  state.inbox.session = await api.getCommitteeSession();
  if (state.inbox.session) await refreshInboxSubmissions();
  state.inbox.loading = false;
  render();
}

async function refreshInboxSubmissions() {
  try {
    state.inbox.submissions = await api.fetchAdminSubmissions(state.inbox.session.access_token);
  } catch (e) {
    state.inbox.authError = e.message;
    state.inbox.session = null;
  }
}

async function committeeSignIn() {
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  state.inbox.authError = '';
  try {
    state.inbox.session = await api.committeeSignIn(email, password);
    state.inbox.loading = true;
    render();
    await refreshInboxSubmissions();
  } catch (e) {
    state.inbox.authError = e.message;
  }
  state.inbox.loading = false;
  render();
}

async function committeeSignOut() {
  await api.committeeSignOut();
  state.inbox.session = null;
  state.inbox.submissions = [];
  render();
}

async function sendReply(id) {
  const draft = (state.inbox.drafts[id] || '').trim();
  if (!draft) return;
  await api.sendAdminReply(state.inbox.session.access_token, id, draft);
  delete state.inbox.drafts[id];
  await refreshInboxSubmissions();
  render();
}

// ───────────────────────── Event delegation ─────────────────────────

document.getElementById('app').addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  const { action } = target.dataset;

  switch (action) {
    case 'go-tab':
      setTab(target.dataset.tab, { mode: target.dataset.mode });
      break;
    case 'open-event':
      state.eventDetailId = target.dataset.id;
      renderEventSheet();
      break;
    case 'toggle-rsvp':
      e.stopPropagation();
      toggleRsvp(target.dataset.id);
      break;
    case 'set-learn-mode':
      if (state.learnMode === 'live' && target.dataset.mode !== 'live' && state.liveUnsub) {
        state.liveUnsub();
        state.liveUnsub = null;
      }
      state.learnMode = target.dataset.mode;
      render();
      if (state.learnMode === 'live') loadLiveSession();
      break;
    case 'start-quiz':
      startQuiz(target.dataset.id);
      break;
    case 'exit-quiz':
      state.quiz.subjectId = null;
      render();
      break;
    case 'pick-answer':
      pickAnswer(Number(target.dataset.index));
      break;
    case 'quiz-next':
      quizNext();
      break;
    case 'retake-quiz':
      startQuiz(state.quiz.subjectId);
      break;
    case 'vote-live':
      voteLive(target.dataset.key);
      break;
    case 'react-live':
      reactLive();
      break;
    case 'set-welfare-mode':
      state.welfareMode = target.dataset.mode;
      render();
      if (state.welfareMode === 'inbox') loadInbox();
      break;
    case 'set-category':
      state.category = target.dataset.cat;
      render();
      break;
    case 'submit-welfare':
      submitWelfare();
      break;
    case 'new-submission':
      state.sent = false;
      render();
      break;
    case 'committee-sign-in':
      committeeSignIn();
      break;
    case 'committee-sign-out':
      committeeSignOut();
      break;
    case 'send-reply':
      sendReply(target.dataset.id);
      break;
  }
});

document.getElementById('app').addEventListener('input', (e) => {
  if (e.target.id === 'welfare-message') {
    state.message = e.target.value;
    const btn = document.getElementById('welfare-submit-btn');
    const canSubmit = state.message.trim().length > 0;
    btn.disabled = !canSubmit;
    btn.classList.toggle('accent', canSubmit);
  } else if (e.target.dataset.replyId) {
    state.inbox.drafts[e.target.dataset.replyId] = e.target.value;
  }
});

document.getElementById('sheet-close').addEventListener('click', () => {
  state.eventDetailId = null;
  renderEventSheet();
});
sheetBackdrop.addEventListener('click', (e) => {
  if (e.target === sheetBackdrop) {
    state.eventDetailId = null;
    renderEventSheet();
  }
});

tabbarEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (btn) setTab(btn.dataset.tab);
});

// ───────────────────────── Init ─────────────────────────

async function init() {
  const [events, subjects, committee] = await Promise.all([
    api.fetchEvents(),
    api.fetchSubjects(),
    api.fetchCommittee(),
  ]);
  state.events = events;
  state.subjects = subjects;
  state.committee = committee;
  state.myRsvps = api.fetchMyRsvps();
  state.mySubmissions = api.getMySubmissions();
  state.backendConfigured = await api.isBackendConfigured();
  render();

  if (state.mySubmissions.length) {
    state.mySubmissions = await api.refreshMySubmissions();
    if (state.tab === 'welfare') render();
  }
}

init();
