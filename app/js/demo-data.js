// Fallback content shown when no Supabase backend is configured yet (or it's
// briefly unreachable) — mirrors supabase/schema.sql's seed data so the demo
// and the real backend look identical. Every read path in api.js falls back
// to this; nothing here is ever the source of truth once a backend exists.

export const DEMO = {
  events: [
    { id: 'e1', title: 'Clinical Skills Workshop: Suturing', tag: 'Workshop', tagKey: 'accent', date: 'Wed 6 Aug', time: '6:00–8:00pm', location: 'Building 85, Skills Lab', attendees: 34, desc: 'Hands-on suturing practice in small groups with qualified tutors. Gloves and suture kits provided — just bring yourself and steady hands.' },
    { id: 'e2', title: 'Welfare & Wellbeing Social', tag: 'Social', tagKey: 'neutral', date: 'Fri 15 Aug', time: '5:30pm', location: "Students' Union", attendees: 52, desc: 'An evening to unwind before results season — refreshments, board games and a chance to meet the welfare team informally.' },
    { id: 'e3', title: 'Guest Talk: A Day in A&E', tag: 'Talk', tagKey: 'accent', date: 'Tue 26 Aug', time: '7:00pm', location: 'Online (Zoom)', attendees: 19, desc: 'An A&E registrar walks through a typical shift, career path into emergency medicine, and takes audience questions.' },
  ],

  subjects: [
    { id: 'cardio', name: 'Cardiology', desc: 'ECGs, murmurs & acute coronary syndromes', questions: [
      { q: 'A 58-year-old presents with crushing central chest pain radiating to the jaw. First-line investigation?', options: ['12-lead ECG', 'Chest X-ray', 'Full blood count', 'Abdominal ultrasound'], correct: 0 },
      { q: 'Which finding is classic for pericarditis on ECG?', options: ['ST depression in V1–V4', 'Saddle-shaped ST elevation', 'Delta wave', 'Prolonged QT'], correct: 1 },
      { q: 'First-line drug for symptom relief in stable angina?', options: ['GTN spray', 'Warfarin', 'Metformin', 'Salbutamol'], correct: 0 },
    ]},
    { id: 'anatomy', name: 'Anatomy', desc: 'Upper limb, thorax & neuroanatomy', questions: [
      { q: 'The brachial plexus is formed by the ventral rami of which spinal nerves?', options: ['C1–C4', 'C5–T1', 'T1–T4', 'L1–L4'], correct: 1 },
      { q: 'Which nerve is most at risk in a mid-shaft humeral fracture?', options: ['Median nerve', 'Ulnar nerve', 'Radial nerve', 'Axillary nerve'], correct: 2 },
      { q: 'The diaphragm is innervated primarily by which nerve?', options: ['Vagus nerve', 'Phrenic nerve', 'Intercostal nerve', 'Recurrent laryngeal nerve'], correct: 1 },
    ]},
    { id: 'pharm', name: 'Pharmacology', desc: 'Mechanisms, interactions & prescribing', questions: [
      { q: 'Which drug class commonly causes a dry cough as a side effect?', options: ['Beta blockers', 'ACE inhibitors', 'Statins', 'Calcium channel blockers'], correct: 1 },
      { q: "Warfarin's anticoagulant effect is reversed by?", options: ['Vitamin K', 'Protamine sulfate', 'Naloxone', 'Flumazenil'], correct: 0 },
      { q: 'Which antibiotic class carries cross-reactivity risk with penicillin allergy?', options: ['Macrolides', 'Tetracyclines', 'Cephalosporins', 'Aminoglycosides'], correct: 2 },
    ]},
  ],

  committee: [
    { name: 'Yusuf Ahmed', role: 'President', year: 'Year 4 Medicine', initials: 'YA' },
    { name: 'Maryam Khatun', role: 'Vice President', year: 'Year 3 Medicine', initials: 'MK' },
    { name: 'Aisha Begum', role: 'Welfare Officer', year: 'Year 2 Medicine', initials: 'AB' },
    { name: 'Bilal Hussain', role: 'Events Officer', year: 'Year 3 Medicine', initials: 'BH' },
    { name: 'Fatima Iqbal', role: 'Academic Officer', year: 'Year 5 Medicine', initials: 'FI' },
    { name: 'Omar Farooq', role: 'Treasurer', year: 'Year 1 Medicine', initials: 'OF' },
  ],

  live: {
    title: 'Approach to Chest Pain',
    instructor: 'Dr. S. Hussain · Cardiology',
    question: 'Which investigation would you request first?',
    options: [
      { key: 'ecg', label: '12-lead ECG' },
      { key: 'trop', label: 'Troponin' },
      { key: 'cxr', label: 'Chest X-ray' },
      { key: 'echo', label: 'Echocardiogram' },
    ],
    votes: { ecg: 18, trop: 42, cxr: 9, echo: 5 },
    reactionCount: 27,
  },

  categories: ['Academic stress', 'Financial', 'Mental health', 'Other'],

  // Shown read-only in the Committee inbox tab when no backend is connected,
  // purely so the screen isn't empty — never real data, never editable.
  inboxSeed: [
    { id: 'demo-1', code: 'MW-118', category: 'Mental health', message: 'Feeling really overwhelmed with exam revision and placement at the same time — not sure how to cope.', status: 'replied', reply: "Thank you for trusting us with this. You're not alone — our welfare officer would love a private chat, and we've flagged the university wellbeing service too. Look out for a message." },
    { id: 'demo-2', code: 'MW-233', category: 'Financial', message: "Struggling to afford textbooks this term and didn't want to ask in the group chat.", status: 'pending', reply: '' },
  ],
};
