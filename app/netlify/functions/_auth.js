const { admin } = require('./_supabase');

// Verifies the caller's Supabase access token and that they're an invited
// committee admin (a row in committee_admins) — not just a signed-in user.
async function requireCommittee(event) {
  const header = event.headers.authorization || event.headers.Authorization || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;

  const supabase = admin();
  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user) return null;

  const { data: row } = await supabase
    .from('committee_admins')
    .select('user_id, name')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (!row) return null;

  return { id: userData.user.id, name: row.name };
}

module.exports = { requireCommittee };
