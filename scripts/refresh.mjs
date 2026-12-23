// Renews the Instagram key (they last 60 days) and saves the new one,
// encrypted with TOKEN_PASSWORD, as token.enc. Runs every week.
import { readJSON, writeJSON, exists, ig, getToken, encrypt, commitPush, problem, log, iso } from './lib.mjs';

async function main() {
  const pw = process.env.TOKEN_PASSWORD;
  if (!pw || pw.length < 16) {
    return problem('The TOKEN_PASSWORD secret is missing or shorter than 16 characters, so the key can\'t be renewed and will stop working 60 days after it was made. Add it in Settings > Secrets and variables > Actions.');
  }
  const { token, src } = await getToken();
  let fresh;
  try {
    fresh = await ig('GET', '/refresh_access_token', { grant_type: 'ig_refresh_token' }, token);
  } catch (e) {
    // A key less than a day old can't be renewed yet. That's fine if the
    // current one has plenty of life left.
    const prev = exists('token.enc') ? readJSON('token.enc') : null;
    const daysLeft = prev?.expires ? (Date.parse(prev.expires) - Date.now()) / 864e5 : null;
    if (daysLeft === null || daysLeft > 14) {
      log(`Couldn't renew this week (${e.message}). The key still works; trying again next week.`);
      return;
    }
    return problem(`The Instagram key couldn't be renewed (${e.message}) and has about ${Math.round(daysLeft)} days left. Send this to Claude.`);
  }
  if (process.env.GITHUB_ACTIONS) console.log('::add-mask::' + fresh.access_token);
  const expires = new Date(Date.now() + (fresh.expires_in || 0) * 1000).toISOString();
  writeJSON('token.enc', { ...encrypt(fresh.access_token, pw), renewed: iso(), expires });
  commitPush(['token.enc'], 'Renew the Instagram key (encrypted)');
  log(`Renewed the key (was using the ${src}). It now lasts until ${expires.slice(0, 10)}.`);
}

main().catch((e) => problem(e.message));
