// Clears the videos and pictures of posts that went up more than KEEP_DAYS ago.
// They stay on Instagram, and in this project's history. Shows the list only, with DRY=1.
import { rmSync } from 'node:fs';
import { ROOT, readJSON, exists, toClear, commitPush, log } from './lib.mjs';

const old = toClear(readJSON('schedule.json'), readJSON('posted.json')).filter((id) => exists(`media/${id}`));
if (!old.length) log('Nothing old enough to clear.');
else {
  log(`Clearing the files of ${old.length} old posts: ${old.join(', ')}`);
  if (!process.env.DRY) {
    for (const id of old) rmSync(`${ROOT}media/${id}`, { recursive: true });
    commitPush(['media'], 'Clear the files of old posts');
  }
}
