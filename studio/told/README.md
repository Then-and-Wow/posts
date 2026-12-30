# Told stories

A Reel of about a minute: a voice tells one checked story over genuine old
film that moves, with a few words on screen. This is the format that can be
paid (see "The goal" in `PLAYBOOK.md`): not mostly text, not a slideshow.

**The look and the voices** are in `PAGE.md`. For Then & Wow: full screen, with
George and Emma taking turns (the owner said yes on 30 December 2026).

## The AI label

Since 2 December 2026 Instagram stops showing new people any Reel with a
realistic computer voice that doesn't carry its "AI info" label, and repeat
offenders lose reach across the whole page. So every told story says
`"ai_voice": true` in its week file, the robot adds the label
(`is_ai_generated`), and `validate.mjs` refuses a "Told story" that doesn't say
either way. Instagram says the label itself doesn't cost reach. Only a real
person's voice avoids it (`false`).

The label could make people think the *film* is AI, which a history page can't
afford. So the caption always says it: "Real film from 1895. The voice is a
computer's."

## Make one

Stories waiting to be made are in `told/ideas.md`.

Copy `first-cinema/` to a new folder and change four things:

- `story.json`: the lines. `say` is what the voice reads, `cap` is the same
  words split by `|` into captions, `after` is a longer pause, `pace` is
  how fast it's read (0.9 is a tenth slower: use it when `publish.py` says a line goes by
  too fast). `beats` names
  the lines where the music stops, comes back, gets a "no", and hits its
  biggest moment. `fix` corrects names the voice gets wrong.
- `film/`: the clips, trimmed to what's used.
- `films.json`: for each clip, where it starts in the full film, who made it,
  the year, the licence and the page it came from. No licence, no clip.
- `shots.json`: for each line, `[clip, second of the full film, caption it
  starts on, left-right position 0-1, extras]`. Extras: `end` (the second the
  shot must finish on), `to` (stretch or squeeze to reach this second), `x2`
  (pan to here), `still` (hold the first frame), `lift` (brighten), `crop`, `fit` (show
  the whole frame over a blurred copy of itself, for tiny or wide films), `loop`
  (start again when the clip runs out, for films of a second or two).

Or use **pictures instead of film**, or a mix: put `film/<name>.jpg` in, list it in
`films.json` with `"from": 0`, and use it in `shots.json` like a clip. The view
moves slowly across it. Extras for pictures: `x2`, `y`, `y2` (where it slides),
`zoom`, `zoom2`, `zx`, `zy` (how close, and towards what), and `fit` (show the whole
picture over a blurred copy of itself; good for portraits). A story told only
with pictures needs a new one every 3 to 5 seconds, so 12 or more. Aim for at
least half moving film, because slideshows can't be paid.

In `story.json`, `beats` needs only `stop` (the line where the music cuts out)
and `big` (the line where it all comes back). The first line is the hook: 13
words at most. `crf` (29 unless set) makes the file smaller as it goes up.

Then make it, from the `studio` folder:

    python3 told/make.py <story> bm_george      # or bf_emma

It sets the voices up by itself the first time, then does everything: voice,
music, captions, picture and cover, in about a minute. It writes `made.json`,
which goes in the commit.

## Schedule one

In that week's `week.js`, with `const told = require('../../told/post.js');` at the top:

    { ...told('banned-vampire', 'bf_emma'), slug: 'banned-vampire', date, time,
      title: 'Told story: ...', cover: 'A headline<br>for the grid', story: 'fame',
      source, hook, topic, why, openings: [four you turned down], caption }

Then `node build.js` and `publish.py` as for any other post. The caption must say
"Real film from 1922. The voice is a computer's."

## What makes it work

- **Start on the thing itself moving**, not on a title. The voice starts at
  once and the first line says why this film matters.
- **Every cut lands on a caption**, so picture and words change together.
- **Let the film do the punchline.** The skeleton appears on "They say no", and
  the rocket hits the Moon on the music's biggest note. Find the exact frame
  first, then use `end`.
- **Look at a sheet of frames**: `ffmpeg -i out/full-bm_george.mp4 -vf
  "fps=1/2,scale=270:480,tile=11x4" -frames:v 1 sheet.png`. In the tall crop
  people walk out of the picture; move the crop with `x` and `x2`.
- **Check the names before recording.** The voice said "George-iz Mayliz" for
  Georges Méliès. Print the sounds with `Tokenizer().phonemize(line, 'en-gb')`.
- **Say nothing the film doesn't show.** The Moon film is from 1902 and the
  train film wasn't shown that night, so the words say so.

- **Watch the size.** Aim for 8 to 15 MB, against under 1 MB for a text Reel. The
  pieces of film (`film/*.mp4`) are left out of the commit on purpose: `films.json`
  says exactly where each came from, so they can be fetched again. The robot clears
  the files of posts from more than 30 days ago (`scripts/tidy.mjs`), because
  GitHub's web space holds 1 GB. When `du -sh .git` passes 2 GB, tell the owner it's
  time for a second project just for videos.

## Finding film

Wikimedia Commons, films marked public domain, made before 1930. One request
at a time, wait as long as it asks after a 429, and use the lighter copies under
`/commons/transcoded/`: the originals are nearly always refused. To find the best
moments, fetch the whole film once in the smallest copy (240p) and look at sheets of
frames. Then fetch only those moments in the big copy, with one request each:
`python3 told/clips.py <address> <folder> name=start+seconds ...`. For a picture,
never ask for the original: take a ready-made size (500, 960, 1280 or 1920). Leave
an evening for it, not an hour before posting.
