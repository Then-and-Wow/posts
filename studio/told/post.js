// For week.js: `...told('le-prince')` fills in everything a told story's post needs
// from told/<story>/made.json (written by make.py), so its words are checked for
// repeats and easy reading like any other post's.
const fs = require('fs'), path = require('path');
module.exports = (story, voice = 'bm_george', look = 'full') => {
  const dir = path.join(__dirname, story), J = JSON.parse(fs.readFileSync(path.join(dir, 'story.json')));
  const made = path.join(dir, 'made.json');
  const all = fs.existsSync(made) ? JSON.parse(fs.readFileSync(made)).lines : J.lines.map((l) => [l.say.split(' ').length / 2.8, l.cap.split('|').join(' ')]);
  const lines = all.filter(([, t]) => !t.startsWith('Follow ')); // every story ends the same way, so that isn't a repeat
  return { kind: 'reel', format: 'Told story', ai_voice: true, told: { story, voice, look }, frames: lines.map(([s, t], k) => [Math.max(s, 0.5), k ? `<p>${t}</p>` : `<h1>${t}</h1>`, 'told']) };
};
