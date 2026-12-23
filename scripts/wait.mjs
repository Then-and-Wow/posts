// GitHub wakes the robot roughly once an hour, not to the minute. So if a post
// is due soon, this waits until its exact time before the robot carries on.
import { readJSON, log, ukTime, sleep } from './lib.mjs';

const MAX_MINUTES = 100; // longer than the usual gap between wake-ups

const posted = readJSON('posted.json');
const now = Date.now();
const times = readJSON('schedule.json').posts
  .filter((p) => p.auto !== false && (!posted[p.id] || posted[p.id].status === 'retry'))
  .map((p) => Date.parse(p.when));
if (times.some((t) => t <= now)) log('Something is due already, so there is no need to wait.');
else {
  const next = Math.min(...times);
  if (next - now > MAX_MINUTES * 60e3) log(times.length ? `Nothing due soon. Next: ${ukTime(next)}.` : 'Nothing else is scheduled.');
  else {
    log(`Waiting ${Math.ceil((next - now) / 60e3)} minute(s), until ${ukTime(next)}.`);
    await sleep(next - now + 1000);
  }
}
