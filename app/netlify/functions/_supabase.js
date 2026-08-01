const { createClient } = require('@supabase/supabase-js');

let client = null;

// Service-role client — bypasses RLS, so it only ever lives inside these
// Netlify Functions and is never sent to the browser.
function admin() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set in this Netlify site\'s environment');
    }
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

module.exports = { admin };
