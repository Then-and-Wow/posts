# This page: Then & Wow

The brief for one page. `PLAYBOOK.md` says how to run it; this says what it is.

- **Account:** @thenandwowhistory, "Then & Wow | History Facts". Faceless.
- **Promise:** "The past was weirder than you were taught."
- **For:** English speakers anywhere, mostly 18 to 40, scrolling for something surprising. The page is made in Britain and sounds it (UK spelling, dates like 3 May 2027), but no post should need British knowledge to work: say what the thing is, and give the country. Pick stories from anywhere. `bank.json` was written with British readers in mind, so use only the ideas that travel, and replace the rest with stories from other places.
- **Voice:** curious and punchy, never smug. Lead with the surprise and make the payoff land. Serious topics are told straight.
- **Goal:** new people finding the page, then following. Later, some of them play a daily history game.

## The lens

Take whatever's popular and ask: **"What's the history of this?"**

- Films and actors are trending: how cinema began in a basement; the Westerns that made a star were shot in Spain.
- A big match is on: the 1968 semi-final decided by a coin toss; when women's football was banned.
- A new phone is out: the first mobile call, and who he rang to gloat.
- A heatwave: the summer a city stopped, and what people did before fridges.
- A hit song: the tune is 200 years old, or was banned.

## The fence

- **Always in:** history of any time or place, best when it changes how you see something ordinary.
- **In, with an angle:** anything in the news, on TV, in sport, food, music, tech or language, as long as the post is about its past.
- **Out:** general science or nature facts with no human story, celebrity gossip, "on this day" lists with no surprise, conspiracy theories told as if they might be true, and human rights abuses used as entertainment.

## The week (UK time, 7pm unless a holiday suggests otherwise)

| Day | Format | Kind |
| --- | --- | --- |
| Mon | Did you know? | Reel; from 18 January 2027 a carousel, 6 to 8 slides |
| Tue | Guess first (question, 3-2-1, reveal) | Reel, about 11 s, music `guess` |
| Wed | True or false? (three claims, one false) | Reel, about 19 s, laid out like Myth vs fact |
| Thu | Same time in history (two things you wouldn't think overlapped) | Reel, about 12 s, music `sametime` |
| Fri | The dark side (serious story; sources in the caption, and on the last slide of a carousel) | Reel; from 15 January 2027 a carousel, about 5 to 8 slides |
| Sat | Myth vs fact (three myths, three corrections) | Reel, about 19 s, music `myth` |
| Sun | In the news (slug `in-the-news`): the history behind something happening this week | Reel, 12 to 15 s |

**Extra posts** (Job C) use any of these, or:

| Format | What it is |
| --- | --- |
| True story | Reel, 12 to 15 s, music `sametime`: three short lines that each make it stranger, then the explanation. Tags `intro`, `twist1`, `twist2`, `explain`. First used for the Christmas UFO and the 1904 marathon. |

| Told story | Reel, about a minute: a voice tells one true story over genuine old film or pictures that move. One a day from 2 January 2027, always at 08:00 (the first post of the day has been shown to the most people), full screen, George and Emma taking turns. How to make one: `told/README.md`. |
| One picture | Reel, 7 s: one photograph so odd that it needs no introduction, one line on it, and the whole story in the caption (`one: true` in week.js, no `explain` frame). One a day from 2 January 2027, at 10:00 or 12:00. |

**How many a day (UK times):** five until 31 December 2026; **seven from 1 January 2027** (10:00 and 14:00 added); **ten from 7 January** (06:00, 17:30 and 21:00 added; brought forward from the 11th by the growth review on 2 January). The times are in `page.json`. On 30 December the owner said "let's see if we can push the boundaries on how much we can post", and left the number to us. The biggest history pages we looked at post 9 to 12 a day. **All Reels until 12 January, then two swipe posts a week at most.** The first is a short test on Friday 15 January; if it gets no warning, Mondays join in.

**What each time catches:** 08:00 (breakfast in Britain, afternoon in India, evening in Sydney), 12:00 (lunch in Britain, breakfast in New York), 16:00 (late morning in New York, breakfast in Los Angeles), 19:00 (evening in Britain, afternoon in New York) and 23:00 (6pm in New York, 3pm in Los Angeles).

## Kinds of story, and their colours

The colour says what kind of story it is, all year round. Set `story` in week.js; the heading and colours follow. Pick the kind that best says why it's surprising.

| `story` | Heading | Colour | For example |
| --- | --- | --- | --- |
| `origins` | Origins & oddities | blue #67BFE9 | how something ordinary began |
| `fame` | Love, fame & scandal | red #BC1514 | film, music, celebrities, royals, affairs |
| `rebels` | Rebels & rule-breakers | purple #6E42A3 | people who broke the rules, or changed them |
| `hoaxes` | Hoaxes, myths & disasters | yellow #F2C212 | what everyone gets wrong; spectacular failures |
| `war` | War, spies & propaganda | charcoal #262D33 | deceptions, secret work, persuasion |
| `power` | Sport, power & politics | green #03846E | sport, leaders, laws, money |

Charcoal disappears in Instagram's dark mode, so those posts need a big white headline or a `.card` panel. For a post about someone who has just died, set `theme: 'In the news'` so the heading isn't "scandal". "Start here" and round-ups are cream (`paper: true` with their own `theme`).

`bank.json` is grouped by the same six kinds. The months in it are left over from the first plan: take ideas from any group at any time, and mind the ones tied to a date.

## Design

- Posts are 1080×1350; Reels 1080×1920 with text kept out of the bottom 430 px (Instagram's buttons cover it). The build checks for overflow.
- Components in `theme.css`: `.kicker` (pill label), `.label`, `h1`/`h1.xl`/`h2`/`h3`, `p.big`/`p`/`p.sm`, `.card` (paper panel), `.num` (giant number), `.stamp`/`.stamp.f` (TRUE/FALSE), `.tag`/`.tag.f` (Myth/Fact), `.cd` (countdown digit), `.rows` and `.chip` (lists), `.src` (sources list), `.pill`, `.bar`. Copy patterns from the worked example.

## Who decides

On 30 December 2026 the owner said: "I want you to operate as an aggressive business owner independent of me. I don't want to be coming back to suggest ways we increase our strategy, I want you to be an independent social media business owner with an aggressive growth strategy, reviewing every other day how we can be growing more aggressively".

- **Claude decides, and tells the owner afterwards:** the growth strategy, how many posts go out a day, topics, hooks and wording, formats (told stories and their voices included), the mix of Reels and carousels, picture fronts, music, length, posting times, and when each of these changes. Don't ask, and never wait for the owner to suggest the next step. The growth review (Job D) is where the big moves are made.
- **The owner decides:** spending money, anything that can't be undone, the page's topic (the fence) and its name, opening new accounts, and anything about keys or selling. When growth needs one of these, bring **one** at a time, with what it's worth and the exact steps.

## How this page makes money

In the order the doors are likely to open (see "The goal" in the playbook):

1. **Now, at any size:** nothing to sell yet. Build the habit of following: every Reel gives a reason to come back.
2. **From about 1,000 followers:** put something in the bio that earns. First choice is the owner's idea of a daily trivia game; second, a short quiz book made from our checked facts, or links to history books that pay per sale. The owner picks.
3. **From 10,000 and 20,000:** TikTok's and Facebook's pay per view, but only for the told-story format. That's why it's being tested now and not later.

**The told-story test:** one Reel a day from Saturday 2 January 2027 (brought forward from the 4th), full screen, George and Emma taking turns (the owner said yes on 30 December). Judge it after 10 posts on follows and on how long people watch, as well as reach.

## Limits

- At most 2 `grim` posts a week.
- Leave the 19:00 posts from 28 December 2026 to 3 January 2027 as they are unless something in it becomes insensitive: Sunday's recap refers back to each day.
