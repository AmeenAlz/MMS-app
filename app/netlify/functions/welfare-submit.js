const { admin } = require('./_supabase');

function genCode() {
  return 'MW-' + Math.floor(100 + Math.random() * 900);
}

// Creates an anonymous submission and returns a reference code — the only
// credential that can ever retrieve this submission again. Runs on the
// service role specifically because welfare_submissions has no client-facing
// RLS policies at all (see schema.sql); this function is the one door in.
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!category || !message) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing category or message' }) };
  }

  try {
    const supabase = admin();
    let inserted = null;
    for (let attempt = 0; attempt < 5 && !inserted; attempt++) {
      const code = genCode();
      const { data, error } = await supabase
        .from('welfare_submissions')
        .insert({ code, category, message })
        .select('code')
        .single();
      if (!error) {
        inserted = data;
      } else if (error.code !== '23505') {
        // anything other than a duplicate-code collision is a real failure
        throw error;
      }
    }
    if (!inserted) throw new Error('Could not allocate a unique reference code, please try again');
    return { statusCode: 200, body: JSON.stringify({ code: inserted.code }) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
  }
};
