# Lessons

What running these pages has taught us, shared by all of them. The owner's instruction, 31 December 2026: keep learning what works and what doesn't, use it every day and every week, and start each new page with everything the others have learned.

- **Before making anything, read this page.** It's short on purpose. `learnings.md` is this page's diary: the dates, the tests and the reasons.
- **Keep it true.** Run `node studio/evidence.mjs`: it works out what each kind of post did, on every page we run. Change the numbers and the "how sure" when they move. PLAYBOOK.md ("Lessons") says when. Last gone through: 31 December 2026.
- **How sure:** *Known* (Instagram's own rule, or it happened to us and there's one explanation), *Strong* (at least 10 posts each side and too big for luck), *Likely* (8 each side, luck would do it less than 1 time in 20), *Hunch* (anything less, including what bigger pages do). Only the first two are facts. A hunch is a bet: act on it if it's easy to undo, and say when it gets checked.
- **On a new page:** *Start with it* means from the first post. *Test it first* means it may only be true of history, so make it one of the new page's first bets.

## How Instagram treats a page

| Lesson | How we know | How sure | On a new page | Where it's built in |
| --- | --- | --- | --- | --- |
| A brand-new account isn't shown to strangers for its first few days, so its first posts reach nobody. | Account Status said so on 21 December and had cleared by the 24th. Two posts before that reached 1 person between them. | Known | Start with it: ask the owner for a screenshot of Account Status, and hold the best stories until "Recommendation eligibility" is green. | "Starting a new page" |
| No swipe posts for the first three weeks. | Our only two spam warnings were both on swipe posts (25 and 26 December). They reached 0 to 2 people each, when Reels reached 11 or 12. No Reel has had a warning. | Hunch, but the cost of being wrong is high | Start with it | `no_carousels_until` in `page.json` |
| Five Reels a day is safe from the first week. | 23 posts in a row since 26 December, no warning, all from a page under ten days old. | Known for five | Start with it: three a day, then five after two clean days. | `posts_a_day` |
| Instagram can say "failed" and still put the post up. Trying again made three copies. | 25 December, 19:00, 19:02 and 19:31. | Known | Start with it | The robot looks at the page before it tries again |
| "Established presence" in orange is only about earning money, which a new account can't do yet. It doesn't limit who sees us. | On the owner's screenshots of 24 and 31 December, with "Recommendation eligibility" green both times. | Known | Start with it: ignore it, and don't ask Instagram for a review. | |
| Fewer people reached doesn't mean we're being held back. Check Account Status before blaming it. | Reach halved from 27 to 30 December while every limit stayed green. | Known | Start with it | Job D |
| A computer voice needs Instagram's AI label, or strangers won't be shown it. | Instagram's rule since 2 December 2026. | Known | Start with it | `ai_voice` |
| Instagram doesn't pay for views, and Facebook won't pay for words on a plain background. No Reels on Facebook until about 18,000 followers. | Meta's own money rules. | Known | Start with it | "The goal" in PLAYBOOK.md |

## What makes people stop

| Lesson | How we know | How sure | On a new page | Where it's built in |
| --- | --- | --- | --- | --- |
| Open on a genuine picture, never a plain card. | Pictures (10): 57% leave within 3 seconds and 5.2 s watched. Plain cards (23): 82% and 2.4 s. Fewer leaving is now *Strong* (luck does it 1 time in 100). Reach is level (21 against 24), so the earlier worry that pictures reach fewer people has gone. All 15 big history pages we looked at use real pictures. Reach to be settled on 14 January. | Strong for stopping people, hunch for reach | Start with it | `publish.py` asks for a picture |
| Don't start with a date. | "In 1504," lost 85%. | Hunch | Start with it | "The front slide" |
| A guessing question on a plain card is our weakest opening. | 10 posts: typical reach 12 against 27, and 86% leave against 78%. They're also our shortest posts, so it could be either. | Hunch | Start with it: let the picture be the puzzle instead. | Job C |
| One strange photograph, with the story in the caption, is what big pages live on. | 47 to 50 of the last 50 posts on two big history pages, and 49 of 50 on a third (31 December). Ours started on 2 January: the first reached 81 in eight hours. | Hunch | Test it first, by looking at that topic's own big pages. | "One picture" in `PAGE.md` |

## What people are shown, and when

| Lesson | How we know | How sure | On a new page | Where it's built in |
| --- | --- | --- | --- | --- |
| Posts before 3pm reach more people, 08:00 most of all. | Typical reach 44 against 10. But our two best posts, Tesla and Dracula, both went out at 23:00. | Hunch | Start with it, and spread the first week's posts over the day to find that page's own best hours. | `posts_a_day` |
| **A post being skipped a lot hasn't stopped it being shown.** | Posts at 08:00 lose the most people (88%) and reach the most. So for now reach looks like a helping Instagram hands out, not a reward. | Hunch | Keep watching: if it holds, more tries matter more than better openings while a page is tiny. | Job D |
| Famous people and things travel. | Best so far: Tesla (114), Dracula and Oscar Wilde (103), Harry Potter's alchemist (101), 66 goals in one day (99), Liszt's fans (70). | Hunch | Start with it: something they already know, then the part they don't. | "Pick" |
| Ordinary life long ago, train crashes and small human quarrels travel. | The best posts on the big history pages. | Hunch | Only this page. Find that topic's own list first. | Job C |

## What makes people follow

| Lesson | How we know | How sure | On a new page | Where it's built in |
| --- | --- | --- | --- | --- |
| Ask for the follow early, not on the last screen. | Since pictures came in, people watch about 5 seconds, and the ask came after about 8. About 1,300 people were reached from 30 December to 2 January, and 1 followed. Shown from the second screen on posts from 3 January. | Hunch | Start with it | `build.js`; to be checked on 12 January |
| A told story with a voice holds people far longer. | The first one (2 January): 15.6 seconds watched on average against about 5, and our widest reach (116) in half a day. Only one so far. | Hunch | Test it in the first week | Job C |

## How we work

| Lesson | How we know | On a new page |
| --- | --- | --- |
| Choose the picture first, then write the story to fit it. | Stories with no good picture had to be thrown away. | Start with it |
| Read every post as someone who's never heard of the subject. Everything on a slide needs explaining by the slides before it. | The owner was lost by a bridge in the Clint Eastwood post. | Start with it |
| A doubt in the caption has to show in the headline too. | A Reel said a story as fact while its caption said accounts differ. | Start with it |
| About four words a second, short sentences. | The owner asked for it. `readable.py` checks it. | Start with it |
| Never the same post twice. | `repeats.py` and `used-facts.md`. | Start with it, and check the other pages' lists too |
| For free pictures, search the web limited to commons.wikimedia.org for the exact file name, then fetch them all in one go. | Commons' own search is slow, and slows us down after about 15 requests. | Start with it |

## No difference so far

Not worth fussing over until the numbers move. Each is a fair comparison of 25 Reels, up to 30 December 2026.

- **Following the news, or simply telling a great story.** Typical reach 19 against 44, but luck does that 4 times in 10. The whole method leans on the news, so this is the one to watch: if planned stories are still level on 14 January, make more of them.
- **A trending song, or our own music.** 20 against 20.
- **Headline words landing one by one, or all at once.** One by one lost a few more people (84% against 76%) but reached more (53 against 18), and luck explains both. We stopped them on 30 December on thinner evidence than we thought. Fair to try again once pictures are settled.

## Looked true, and wasn't

A lesson that fades moves here with its numbers, so no page tries it again without a reason.

- **Swipe posts are how a small page grows** (23 to 26 December 2026). True in studies of bigger pages, not on a page nobody follows yet: ours reached 0 to 2 people each.
