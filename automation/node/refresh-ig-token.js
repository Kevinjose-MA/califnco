/**
 * Turns a short-lived Facebook user token into a NON-EXPIRING Page access token
 * for the Instagram account, and saves it as IG_ACCESS_TOKEN in automation/.env.
 *
 * Needs in automation/.env:
 *   FB_USER_TOKEN              token from Graph API Explorer
 *   FB_APP_ID, FB_APP_SECRET   only if that token is short-lived (Meta app > App settings > Basic)
 *   IG_USER_ID                 instagram_business_account id (to pick the right Page)
 *
 *   node --env-file=../.env refresh-ig-token.js
 *
 * Never prints a token. Clears FB_USER_TOKEN from .env when done.
 */
const fs = require('fs');
const path = require('path');

const ENV_FILE = path.join(__dirname, '..', '.env');
const V = process.env.IG_API_VERSION || 'v27.0';
const G = `https://graph.facebook.com/${V}`;
const { FB_APP_ID, FB_APP_SECRET, FB_USER_TOKEN, IG_USER_ID } = process.env;

async function get(url) {
  const res = await fetch(url);
  const json = await res.json();
  if (json.error) throw new Error(`${json.error.type || 'Error'} ${json.error.code}: ${json.error.message}`);
  return json;
}

/** Replace (or add) KEY=value in .env without touching other lines. */
function setEnv(key, value) {
  const lines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (i >= 0) lines[i] = `${key}=${value}`;
  else lines.push(`${key}=${value}`);
  fs.writeFileSync(ENV_FILE, lines.join('\n'));
}

(async () => {
  const missing = Object.entries({ FB_USER_TOKEN, IG_USER_ID }).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`Set ${missing.join(', ')} in automation/.env`);

  // debug_token works with the token itself as the access token, so no app secret is needed to inspect it.
  const debug = async (t) => (await get(`${G}/debug_token?input_token=${encodeURIComponent(t)}&access_token=${encodeURIComponent(t)}`)).data;

  // 1. Page tokens only stop expiring when fetched with a LONG-lived user token (~60 days).
  let userToken = FB_USER_TOKEN;
  const u = await debug(userToken);
  const hoursLeft = u.expires_at ? (u.expires_at * 1000 - Date.now()) / 36e5 : Infinity;
  if (hoursLeft > 24) {
    console.log('1. user token is already long-lived');
  } else {
    if (!FB_APP_ID || !FB_APP_SECRET) throw new Error('User token is short-lived: set FB_APP_ID and FB_APP_SECRET in automation/.env to exchange it');
    userToken = (
      await get(
        `${G}/oauth/access_token?grant_type=fb_exchange_token&client_id=${FB_APP_ID}&client_secret=${encodeURIComponent(FB_APP_SECRET)}&fb_exchange_token=${encodeURIComponent(FB_USER_TOKEN)}`
      )
    ).access_token;
    console.log('1. exchanged for a long-lived user token');
  }

  // 2. Page tokens fetched with a long-lived user token don't expire.
  const pages = await get(`${G}/me/accounts?fields=name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(userToken)}`);
  const page = (pages.data || []).find((p) => p.instagram_business_account?.id === IG_USER_ID);
  if (!page) {
    const seen = (pages.data || []).map((p) => `${p.name} -> ${p.instagram_business_account?.id || 'no Instagram linked'}`).join('; ');
    throw new Error(`No Page linked to IG_USER_ID. Pages this token can see: ${seen || 'none (grant pages_show_list and select the Page)'}`);
  }
  console.log(`2. Page "${page.name}" -> Instagram @${page.instagram_business_account.username}`);

  // 3. Check it really doesn't expire and has the publish permission.
  const dbg = await debug(page.access_token);
  const expires = dbg.expires_at === 0 ? 'never' : new Date(dbg.expires_at * 1000).toISOString();
  console.log(`3. token valid: ${dbg.is_valid}, type ${dbg.type}, expires: ${expires}`);
  const need = ['instagram_basic', 'instagram_content_publish', 'pages_read_engagement'];
  const lacking = need.filter((s) => !(dbg.scopes || []).includes(s));
  if (!dbg.is_valid) throw new Error('Page token is not valid');
  if (lacking.length) throw new Error(`Token is missing permissions: ${lacking.join(', ')}. Add them in Graph API Explorer and generate again.`);

  // 4. Works against the Instagram account?
  const ig = await get(`${G}/${IG_USER_ID}?fields=username&access_token=${encodeURIComponent(page.access_token)}`);
  console.log(`4. Instagram API check: @${ig.username} OK`);

  setEnv('IG_ACCESS_TOKEN', page.access_token);
  setEnv('FB_USER_TOKEN', '');
  console.log('5. saved IG_ACCESS_TOKEN in automation/.env (FB_USER_TOKEN cleared)');
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
