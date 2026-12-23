# This page: Then & Wow

The brief for one page. `PLAYBOOK.md` says how to run it; this says what it is.

- **Account:** @thenandwowhistory, "Then & Wow | History Facts". Faceless.
- **Promise:** "The past was weirder than you were taught."
- **For:** English speakers anywhere, mostly 18 to 40, scrolling for something surprising. The page is made in Britain and sounds it (UK spelling, dates like 3 May 2027), but no post should need British knowledge to work: say what the thing is, and give the country. Pick stories from anywhere. `bank.json` was written with British readers in mind, so use only the ideas that travel, and replace the rest with stories from other places.
- **Voice:** curious and punchy, never smug. Lead with the surprise and make the payoff land. Serious topics are told straight.
- **Goal:** new people finding the page, then following. Later, some of them play a daily history game.

## The fence

- **Always in:** history of any time or place, best when it changes how you see something ordinary.
- **In, with an angle:** anything in the news, on TV, in sport, food, music, tech or language, as long as the post is about its past.
- **Out:** general science or nature facts with no human story, celebrity gossip, "on this day" lists with no surprise, conspiracy theories told as if they might be true, and human rights abuses used as entertainment.

## The week (UK time, 7pm unless a holiday suggests otherwise)

| Day | Format | Kind |
| --- | --- | --- |
| Mon | Did you know? | carousel, 6 to 8 slides |
| Tue | Guess first (question, 3-2-1, reveal) | Reel, about 11 s, music `guess` |
| Wed | True or false? (three claims, one false) | carousel, about 8 slides |
| Thu | Same time in history (two things you wouldn't think overlapped) | Reel, about 12 s, music `sametime` |
| Fri | The dark side (serious story; last slide lists sources) | carousel, about 8 slides |
| Sat | Myth vs fact (three myths, three corrections) | Reel, about 19 s, music `myth` |
| Sun | In the news (slug `in-the-news`): the history behind something happening this week | carousel, 5 to 7 slides |

## Months and colours

A theme a month, each with a fixed colour, so the grid shows blocks of colour. The theme is a flavour, not a rule: trend, proven and new posts don't have to fit it. They still use the month's colour, theme name and look; set the post's own `week` line to suit it.

Set `month` in week.js to `jan`, `feb`, `mar`, `apr`, `may` or `jun` (January #67BFE9, February #BC1514, March #6E42A3, April #F2C212, May #262D33, June #03846E). The theme sets the right text colour. May's charcoal disappears in Instagram's dark mode, so every May post needs a big white headline or a `.card` panel. From July the themes repeat in the same order.

## Design

- Posts are 1080×1350; Reels 1080×1920 with text kept out of the bottom 430 px (Instagram's buttons cover it). The build checks for overflow.
- Components in `theme.css`: `.kicker` (pill label), `.label`, `h1`/`h1.xl`/`h2`/`h3`, `p.big`/`p`/`p.sm`, `.card` (paper panel), `.num` (giant number), `.stamp`/`.stamp.f` (TRUE/FALSE), `.tag`/`.tag.f` (Myth/Fact), `.cd` (countdown digit), `.rows` and `.chip` (lists), `.src` (sources list), `.pill`, `.bar`. Copy patterns from the worked example.

## Limits

- At most 2 `grim` posts a week.
- Leave the launch week (27 December 2026 to 3 January 2027) as it is unless something in it becomes insensitive: Sunday's recap refers back to each day.
