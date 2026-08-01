const { admin } = require('./_supabase');

// Best-effort throttle: resets whenever this function's container recycles,
// so it blunts casual code-guessing but isn't a durable rate limiter. For
// real deployments, put this behind Netlify's rate-limiting config or a
// shared store (e.g. Upstash) keyed the same way.
const attempts = new Map();
const WINDOW_MAX = 20;

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  const code = (event.queryStringParameters || {}).code;
  if (!code) return { statusCode: 400, body: JSON.stringify({ error: 'Missing code' }) };

  const ip = event.headers['x-nf-client-connection-ip'] || 'unknown';
  const key = ip + ':' + code;
  const count = (attempts.get(key) || 0) + 1;
  attempts.set(key, count);
  if (count > WINDOW_MAX) {
    return { statusCode: 429, body: JSON.stringify({ error: 'Too many attempts, try again later' }) };
  }

  try {
    const supabase = admin();
    const { data, error } = await supabase
      .from('welfare_submissions')
      .select('code, category, status, reply, created_at')
      .eq('code', code)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { statusCode: 404, body: JSON.stringify({ error: 'No submission with that code' }) };
    return { statusCode: 200, body: JSON.stringify(data) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
  }
};
