# Then & Wow: the posting robot

This folder posts to Instagram ([@thenandwowhistory](https://www.instagram.com/thenandwowhistory/)) on a schedule, with no one needing to be online.

## How it works

- `schedule.json` lists every post: when it goes out, its slides or video, and its caption.
- `media/` holds the pictures and videos. They're public because Instagram collects them from a web address.
- About once an hour, GitHub wakes the robot (`.github/workflows/post.yml`). If a post is due within 100 minutes, it waits for the exact time (`scripts/wait.mjs`), so posts go out on time. Then it posts it and records it in `posted.json`, so nothing is ever posted twice.
- Every Monday, a second job looks after the Instagram key. A key from Meta's "Unified login" normally never runs out, so it only checks. One from "Instagram login" expires after 60 days, so it's renewed, and the new one is saved in `token.enc`, encrypted with the `TOKEN_PASSWORD` secret, so it's useless to anyone who copies it.

- Every post is also shared as a story, every carousel slide has a written description, and a Reel can use a trending song from Instagram's own cleared list (`audio.json`, refreshed each morning).
- Every morning, a third job saves how each post is doing (views, reach, shares, saves, watch time) to `stats.json`. Claude reads it every Thursday when choosing what to make next, and keeps notes in `studio/learnings.md`. This folder is public, so those numbers are too.
- The same job notes what people around the world are suddenly searching for and reading about, in `trends.json`.

**How Claude decides what to post:** it takes whatever people are talking about and asks this page's question of it: "what's the history of this?" `studio/PLAYBOOK.md` is the method, the same for every page. `studio/PAGE.md` is the brief for this one. `template/` has what's needed to start another.

## What the owner does

1. Once: add two secrets under **Settings → Secrets and variables → Actions**:
   - `IG_TOKEN`: the key from the Meta app (API setup with Unified login → Generate access tokens → Generate token). Its configuration must allow `instagram_content_publish` and `instagram_manage_insights`. Keys from "API setup with Instagram login" work too.
   - `TOKEN_PASSWORD`: any long random password, at least 16 characters. You never need to type it again.
2. Pin the "Start here" post after it goes up. The robot can't pin posts.
3. If something goes wrong, the robot opens an issue in this folder, and GitHub emails you. The issue says what happened in plain English.

## Rules the robot follows

- It only posts to @thenandwowhistory. If the key belongs to another account, it stops.
- It posts one thing per run. If it's more than 12 hours late for a post, it skips it and flags it rather than posting out of order.
- If it isn't sure whether a post went up (for example, the connection dropped at the last second), it flags it for a human instead of trying again.
- Posts marked `"auto": false` in the schedule are skipped.

## Checking without posting

On GitHub: **Actions → Post to Instagram → Run workflow** (leave "Only check" ticked). It checks that the key works, that it can read the numbers, that it belongs to the right account, and that next week's files are online.

## Music

The Reels' music is original, made by Claude from scratch for this page (no samples or library tracks). It shows on Instagram as original audio.
