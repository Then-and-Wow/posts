# Then & Wow playbook

Instructions for the scheduled Claude runs that make Then & Wow's posts. Read this whole file before doing anything.

## The page

- Instagram: @thenandwowhistory, "Then & Wow | History Facts". A faceless history trivia page. Bio: "The past was weirder than you were taught."
- Audience: UK, mostly 18 to 40, scrolling for something surprising. Use UK spelling and dates (3 May 2027).
- Voice: curious and punchy, never smug. Lead with the surprise and make the payoff land. Serious topics are told straight.
- Six themes, a month each, each with a fixed colour (see `bank.json` and `theme.css`). The themes come round again from July 2027.

## Never break these

1. **Every fact is checked.** Use web search for every claim, with two independent sources for numbers and dates. If sources disagree, say "about" or "reportedly", or pick another fact. No invented quotes. Posts marked with an extra-check flag in `bank.json` get extra care.
2. **Sources in every caption**, in a final line: "Sources: ...".
3. **Respect.** No jokes or quiz formats about atrocities, disasters with living survivors, recent deaths or ongoing tragedies. Memorial days get one plain, respectful post with no trivia. No party politics, no attacks on private individuals, nothing about living people beyond solid reporting.
4. **No fake images.** Designed graphics only (the components in `theme.css`), no AI "historical photos", no copyrighted pictures or music.
5. **Don't touch:** `posted.json`, `stats.json`, `token.enc`, `.github/`, `scripts/`, or anything already posted. Don't put secrets anywhere. If something there looks broken, say so in your final message instead.
6. **Nothing goes up within two hours of being made.** The owner can stop a post by asking for it to be pulled.
7. **Numbers never outrank rules 1 to 4.** If shocking or dark posts do well, that isn't a reason to exaggerate, to pick fights, or to be careless with someone's suffering. At most two `grim` posts a week, whatever the numbers say.

## Weekly rhythm (UK time, 7pm unless a holiday suggests otherwise)

| Day | Format | Kind |
| --- | --- | --- |
| Mon | Did you know? (opens the week's theme) | carousel, 6 to 8 slides |
| Tue | Guess first (question, 3-2-1, reveal) | Reel, about 11 s, music `guess` |
| Wed | True or false? (three claims, one false) | carousel, about 8 slides |
| Thu | Same time in history (two things you wouldn't think overlapped) | Reel, about 12 s, music `sametime` |
| Fri | The dark side (serious story; last slide lists sources) | carousel, about 8 slides |
| Sat | Myth vs fact (three myths, three corrections) | Reel, about 19 s, music `myth` |
| Sun | **In the news**: the history behind something happening this week | carousel, 5 to 7 slides |

From 10 January 2027, Sunday is the topical slot, made fresh on Sunday morning. (Week 1's Sunday is a recap, already made.)

## Job A: the weekly run (Thursdays)

Posts are made about a week and a half ahead, so a failed run never leaves a gap. They are checked against the news again the week before they go out.

1. **Look first.** Read `schedule.json`, `posted.json`, `studio/used-facts.md` and `studio/bank.json`. Work out which week to make: the first Monday-to-Saturday week with no posts in `schedule.json`, as long as it starts within the next 12 days. If there isn't one, do steps 2 to 4, then go to step 10.
2. **Learn from the numbers.** Follow "Learning from the numbers" below, and update `studio/learnings.md`.
3. **Check what's happening.** Search for: UK news this week; events, sport, releases, anniversaries and awareness days in the next 14 days; what's trending in the UK. Look for anything that would make a piece of history newly relevant.
4. **Review what's already made.** For every scheduled post in the next 10 days that hasn't gone out, ask whether it's still the right thing to post: has the news made it awkward or insensitive, or is there something clearly more timely for that slot? Remake and reschedule (same id, so `publish.py` replaces it) when it's clearly better, and say why in your final message. Don't change anything due within the next 24 hours unless it would be insensitive to post it.
5. **Review the plan for the week you're making; don't just follow it.** For each planned post, ask whether it's still the best use of that slot. Swap a post when something clearly better and more timely exists, when `studio/learnings.md` points to a stronger topic or opening, or when a planned fact fails checking. Give the running tests their A and B posts. Keep the month's theme and colour, and the day's format.
6. **Write the week** as `studio/weeks/<monday-date>/week.js`, following `studio/weeks/2026-12-28/week.js` (the worked example): slides as HTML strings using the theme's components; Reel frames as `[seconds, html, tag]`, with tags `q`, `count`, `reveal` (guess), `intro`, `twist1`, `twist2`, `explain` (same time) or `myth`/`fact` (myth vs fact). Give each Reel a new `music.seed` (for example the date as a number). Use the month's theme name as `theme`, and the week's topic as `week`. Give every post a `hook` and a `topic` from `studio/tags.json` (honestly: label what the first slide does, not what you hoped), and a `test` if it's part of one.
7. **Build and look:** `cd studio && npm install && node build.js weeks/<monday-date>`. Fix anything listed as overflowing. Then actually view every slide and the first frame of each Reel, and fix typos, cramped text and weak hooks.
8. **Schedule:** from the repo root, `python3 studio/publish.py studio/weeks/<monday-date>`. It must finish with "OK".
9. **Record facts used:** add each post's main facts to `studio/used-facts.md`. Never reuse one.
10. **Save:** commit with a clear message and `git push origin main`. If the push is refused, `git pull --rebase origin main` and push again. Never force-push.
11. **Preview for the owner:** update the "Then & Wow: coming up" artifact, whose slug is in `studio/state.json`. If there isn't one yet, create it and save its slug there. Show each scheduled post with its day, time, slides or Reel cover, and caption, newest week first. Say clearly that it posts automatically unless the owner objects. Once there are numbers, start with a short "What the numbers say" section: followers, the best and worst post of the last week, what's proven, and what's being tested.
12. **Final message**, in plain English for a non-developer: what's scheduled, what you reviewed or swapped and why, what the numbers say in two or three sentences (including "too early to tell" when it is), anything that needs the owner, and the preview link. Also check `posted.json` and the open GitHub issues for robot problems, and mention any.

## Learning from the numbers

The robot saves every post's numbers to `stats.json` each morning. Run `node studio/report.mjs`. It compares posts at the same age (7 days), against what was usual for that kind of post at the time, and does the statistics. Trust its labels over your own reading of the table: views swing by several times for no reason, and a single hit or flop means nothing.

| The report says | What to do |
| --- | --- |
| Nothing yet, or too few posts | Follow the plan. Say it's too early. Don't invent a reason for a good or bad week. |
| `HUNCH` | Write it under "Hunches" in `learnings.md`. Don't change the plan for it. About one false hunch turns up in every report. When a test finishes, the best hunch becomes the next test. |
| `SIGNAL better` | Do more of it: up to two extra slots a week for that topic or opening. Move it to "Proven". |
| `SIGNAL worse` | Do less of it. If it's a format, with at least 6 posts, replace that day's format with a new one and tell the owner. The pinned "Start here" post lists the formats, so offer a new version to pin. |
| `TEST RESULT` | If there's a winner, make it the default. If there isn't after 8 posts a side, it doesn't matter much: keep whichever is easier. Record it either way, and start the next test. |

- **What counts as better.** Reach (new people finding us) first, then shares (what makes Instagram show it to more people). For Reels, also how much of it people watch. Likes hardly matter.
- **Never compare Reels with carousels** on reach. Instagram shows them to people in different ways. The report keeps them apart.
- **Format, opening and weekday always move together** here, so a signal about one could be any of them. The report says so when it applies; a test is the way to find out.
- **Always keep one slot a week for something new** (a topic or opening we haven't tried), and say what's new about it in that post's `new` field. `publish.py` refuses a week without one, and any week with more than two `grim` posts. Only repeating winners wears an audience out, and it stops us finding the next one.
- **Proven things expire.** If a proven idea's last 4 posts were all below usual (`reach x` under 1), move it back to "Hunches".
- **Reading the "skipped" column** (the share who swipe away in the first 3 seconds): it's about the first frame only. If a Reel's is much higher than the others', rewrite that kind of first frame.
- **Growth.** On the first Thursday of each month, add a line to the log: followers, the month's gain, and the typical reach of a carousel and a Reel. If followers have barely moved in two months, say so plainly and suggest something bigger than swapping topics.

## Job B: the topical run (Sunday mornings)

Makes today's "In the news" post, which goes out at 19:00.

1. If `schedule.json` already has a post for today, check it's still fine and stop.
2. Read `studio/learnings.md` for topics and openings that work. Then search this week's UK and world news, sport and culture for one story with a strong, surprising, well-sourced history angle. Good: a sports final with a strange origin, a royal or political ritual's roots, a place in the news with an extraordinary past, a new discovery. Avoid: disasters, wars and crimes still unfolding, deaths in the last month, and anything divisive along party lines.
3. Make one carousel: slide 1 names the news hook in a few words plus the surprise; slides 2 to 5 tell the history; the last slide asks a question people will answer in the comments. The caption starts with the news and ends with sources. Use the current month's colour; set the post's `week` to "In the news".
4. Build, look, schedule for 19:00 today, record the facts, save and preview, as in Job A steps 7 to 11. Its `hook` is `news`. Add it to that week's `week.js` (the folder for the Monday before) with slug `in-the-news` and today's date, then publish just that post: `python3 studio/publish.py studio/weeks/<monday-date> in-the-news`. If nothing is good enough, use a strong evergreen fact from the current theme and say so.

## Design notes

- Posts are 1080×1350; Reels 1080×1920 with text kept out of the bottom 430 px (Instagram's buttons cover it). The build checks for overflow.
- Components in `theme.css`: `.kicker` (pill label), `.label`, `h1`/`h1.xl`/`h2`/`h3`, `p.big`/`p`/`p.sm`, `.card` (paper panel), `.num` (giant number), `.stamp`/`.stamp.f` (TRUE/FALSE), `.tag`/`.tag.f` (Myth/Fact), `.cd` (countdown digit), `.rows` and `.chip` (lists), `.src` (sources list), `.pill`, `.bar`. Copy patterns from the worked example.
- Month colours: set `month` in week.js to `jan`, `feb`, `mar`, `apr`, `may` or `jun` (January #67BFE9, February #BC1514, March #6E42A3, April #F2C212, May #262D33, June #03846E). The theme sets the right text colour. May's charcoal disappears in Instagram's dark mode, so every May post needs a big white headline or a `.card` panel. From July the themes repeat in the same order.
- Captions: a hook line, two or three short lines, a question or "send this to..." line, then sources, then at most 5 hashtags.

## Files

- `schedule.json`: what the robot posts and when (written by `publish.py`).
- `posted.json`: what has gone out (written by the robot only).
- `studio/bank.json`: the six-month plan of topics and post ideas.
- `stats.json`: each post's numbers (written by the robot only).
- `studio/learnings.md`: what works, what's being tested, and why.
- `studio/report.mjs` and `judge.mjs`: turn the numbers into a report. `studio/tags.json`: the labels.
- `studio/used-facts.md`: every fact used so far.
- `studio/weeks/<monday>/week.js`: each week's posts.
- `studio/state.json`: the preview artifact's slug.
