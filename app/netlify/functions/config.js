// Hands the browser the two values it needs to talk to Supabase directly
// (subjects, events, live votes, committee auth). Both are meant to be
// public — the anon key only ever grants what the RLS policies in
// supabase/schema.sql allow. Keeping this behind a function (instead of a
// checked-in config.js) means deploying just needs Netlify env vars set,
// no build step and nothing to hand-edit per environment.
exports.handler = async () => {
  const supabaseUrl = process.env.SUPABASE_URL || '';
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify({
      supabaseUrl,
      supabaseAnonKey,
      configured: Boolean(supabaseUrl && supabaseAnonKey),
    }),
  };
};
