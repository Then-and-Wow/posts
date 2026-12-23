#!/usr/bin/env bash
# Opens one GitHub issue when a run fails, so the owner gets an email.
# If an issue is already open, it adds a comment instead of opening another.
set -u
RUN="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
DETAIL="$(cat "${RUNNER_TEMP:-/tmp}/problem.txt" 2>/dev/null || echo '- No details were recorded. The link below shows what happened.')"
BODY="The robot hit a problem while ${WHAT}.

${DETAIL}

What happened, step by step: ${RUN}

Nothing gets posted twice. If you're not sure what to do, send this page to Claude. Close this issue once it's sorted."
gh label create robot --color F2C212 --description "Posting robot problems" >/dev/null 2>&1 || true
OPEN="$(gh issue list --label robot --state open --json number --jq '.[0].number' 2>/dev/null)"
if [ -n "$OPEN" ]; then
  # At most one comment every 6 hours, so a repeating problem doesn't flood the inbox.
  LAST="$(gh issue view "$OPEN" --json updatedAt --jq .updatedAt)"
  if [ $(( $(date +%s) - $(date -d "$LAST" +%s) )) -gt 21600 ]; then
    gh issue comment "$OPEN" --body "$BODY"
  fi
else
  gh issue create --title "The posting robot needs a look" --label robot --body "$BODY"
fi
