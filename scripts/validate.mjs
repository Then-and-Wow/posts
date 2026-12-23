// Checks schedule.json and the files it points to. Run before pushing:
//   node scripts/validate.mjs
import { readJSON, validateSchedule, ukTime } from './lib.mjs';

const sched = readJSON('schedule.json');
const posted = readJSON('posted.json');
const errs = validateSchedule(sched);
if (errs.length) {
  console.log('Problems:\n' + errs.map((e) => '  ' + e).join('\n'));
  process.exit(1);
}
const rows = [...sched.posts].sort((a, b) => Date.parse(a.when) - Date.parse(b.when));
for (const p of rows) {
  const st = posted[p.id]?.status || (p.auto === false ? 'held' : 'scheduled');
  console.log(`${ukTime(p.when).padEnd(22)} ${p.type.padEnd(9)} ${st.padEnd(10)} ${p.title}`);
}
console.log(`OK: ${rows.length} posts.`);
