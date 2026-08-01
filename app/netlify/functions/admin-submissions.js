const { admin } = require('./_supabase');
const { requireCommittee } = require('./_auth');

// The committee inbox: every welfare submission, in reverse chronological
// order. Auth-gated — see _auth.js — because welfare_submissions has no
// anon-readable RLS policy at all.
exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  const user = await requireCommittee(event);
  if (!user) return { statusCode: 401, body: JSON.stringify({ error: 'Not authorized' }) };

  try {
    const supabase = admin();
    const { data, error } = await supabase
      .from('welfare_submissions')
      .select('id, code, category, message, status, reply, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return { statusCode: 200, body: JSON.stringify(data) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
  }
};
