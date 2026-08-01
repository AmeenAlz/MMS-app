const { admin } = require('./_supabase');
const { requireCommittee } = require('./_auth');

// Records the welfare officer's private reply against a submission. The
// student retrieves it later purely by code (welfare-lookup.js) — no
// notification path links back to a person.
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  const user = await requireCommittee(event);
  if (!user) return { statusCode: 401, body: JSON.stringify({ error: 'Not authorized' }) };

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }
  const id = typeof body.id === 'string' ? body.id : '';
  const reply = typeof body.reply === 'string' ? body.reply.trim() : '';
  if (!id || !reply) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing id or reply' }) };
  }

  try {
    const supabase = admin();
    const { error } = await supabase
      .from('welfare_submissions')
      .update({ reply, status: 'replied', replied_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
  }
};
