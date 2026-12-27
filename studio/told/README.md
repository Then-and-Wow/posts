# Told stories

A Reel of about a minute: a voice tells one checked story over genuine old
film that moves, with a few words on screen. This is the format that can be
paid (see "The goal" in `PLAYBOOK.md`): not mostly text, not a slideshow.

**The owner chooses the look and the voice first. Nothing in this format is
posted until they have.** The choice goes in `PAGE.md` once it's made.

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

Copy `first-cinema/` to a new folder and change four things:

- `story.json`: the lines. `say` is what the voice reads, `cap` is the same
  words split by `|` into captions, `after` is a longer pause. `beats` names
  the lines where the music stops, comes back, gets a "no", and hits its
  biggest moment. `fix` corrects names the voice gets wrong.
- `film/`: the clips, trimmed to what's used.
- `films.json`: for each clip, where it starts in the full film, who made it,
  the year, the licence and the page it came from. No licence, no clip.
- `shots.json`: for each line, `[clip, second of the full film, caption it
  starts on, left-right position 0-1, extras]`. Extras: `end` (the second the
  shot must finish on), `to` (stretch or squeeze to reach this second), `x2`
  (pan to here), `still` (hold the first frame), `lift` (brighten), `crop`.

Then, from this folder:

    python voice.py  <story> bm_george         # needs the voices, below
    python sound.py  <story> bm_george
    node captions.js <story> bm_george full     # or: frame
    python cut.py    <story> bm_george full     # about a minute; out/ holds the result

Voices: George `bm_george`, Emma `bf_emma`. To set up:
`pip install kokoro-onnx soundfile numpy`, then put `kokoro.onnx` and
`voices.bin` in `voices/` (the "model-files-v1.0" release of
thewh1teagle/kokoro-onnx on GitHub; the smaller int8 model is fine). They're
free to use, and too big to keep here.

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

- **Watch the size.** A finished one is 20 to 25 MB, against under 1 MB for a
  text Reel. At one a day the project fills up within months, so go for 10 to
  15 MB (`-crf 28` in `cut.py`) and keep only the clips a story uses.

## Finding film

Wikimedia Commons, films marked public domain, made before 1930. One request
at a time, wait as long as it asks after a 429, and use the lighter copies under
`/commons/transcoded/`: the originals are nearly always refused. Fetch only the
part you need: `ffmpeg -ss 318 -i <address> -t 70 -c copy part.webm`. Leave an
evening for it, not an hour before posting.
