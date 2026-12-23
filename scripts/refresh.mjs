// Renews the Instagram key (they last 60 days) and saves the new one,
// encrypted with TOKEN_PASSWORD, as token.enc. Runs every week.
// Keys from "Unified login" can't be renewed this way. They normally never run
// out; if this one will, the owner gets a month's notice.
import { readJSON, writeJSON, exists, ig, getToken, keyDetails, encrypt, mark, commitPush, problem, log, iso, ukTime } from './lib.mjs';

async function main() {
  const { token, src, service } = await getToken();
  if (service === 'facebook') {
    let expires;
    try { ({ expires } = await keyDetails(token)); } catch (e) { return log(`The key works. Meta wouldn't say when it runs out (${e.message}).`); }
    if (expires === null) return log('The key works and never runs out, so there is nothing to renew.');
    if (!expires) return log('The key works. Meta didn\'t say when it runs out.');
    const days = Math.floor((expires - Date.now()) / 864e5);
    if (days > 30) return log(`The key works for another ${days} days.`);
    return problem(`The Instagram key runs out on ${ukTime(expires)}, in ${days} days. Make a new one in the Meta app (Generate token) and paste it over the IG_TOKEN secret.`);
  }
  const pw = process.env.TOKEN_PASSWORD;
  if (!pw || pw.length < 16) {
    return problem('The TOKEN_PASSWORD secret is missing or shorter than 16 characters, so the key can\'t be renewed and will stop working 60 days after it was made. Add it in Settings > Secrets and variables > Actions.');
  }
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
  writeJSON('token.enc', { ...encrypt(fresh.access_token, pw), from: mark(process.env.IG_TOKEN, pw), renewed: iso(), expires });
  commitPush(['token.enc'], 'Renew the Instagram key (encrypted)');
  log(`Renewed the key (was using the ${src}). It now lasts until ${expires.slice(0, 10)}.`);
}

main().catch((e) => problem(e.message));
