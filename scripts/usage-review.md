# Weekly usage review

Instructions for the agent that runs once a week to improve rotoscoper from how it is used. It proposes changes as one pull request. It never merges, publishes to npm or changes telemetry, sharing or the gallery.

## Inputs

1. `node scripts/usage-review.js --days 7 --out /tmp/usage.md`. It needs `POSTHOG_PROJECT_ID`, and either `POSTHOG_PERSONAL_API_KEY` or a network secret that adds the key to requests to us.posthog.com (the cloud environment uses the secret). It gives:
   - per command: runs, failures, p50/p90 time
   - failures by kind and version
   - compare results by viewport
   - finished rebuilds from `roto report`: wall time, compare rounds, how many page×viewports ended clean, the largest gap left, tokens and subagents
   - versions in use
   Run it again with `--days 28` to tell a trend from a bad week.
2. The backlog below: problems seen in real rebuilds that the numbers alone don't explain.
3. The open pull requests from earlier reviews (`gh pr list --label usage-review`). Don't open a second one on the same problem.

## What to look for

- **Quality:** page×viewports that do not end clean, the largest gap left, and compare rounds per page×viewport. Many rounds with little drop means the agent is stuck: look at which section kinds and which pitfalls.
- **Speed:** commands whose p90 is far above p50, and timeouts, by version.
- **Failures:** any kind above 5% of a command's runs, and any kind that appeared with a new version.
- **Tokens:** median input and output per finished rebuild, by version. A rise after a skill change is a regression unless quality rose with it.

## What to change

Choose the one to three changes the data supports best, in this order:
1. CLI fixes for failures and slow commands, with a test.
2. Skill text (`skills/rotoscoper/`): a step agents keep repeating or skipping, a pitfall they keep hitting, guidance that costs tokens without changing the result.
3. Defaults (tolerances, waits, settle times), only when the numbers show the current default is wrong.

Run `npm test` before opening the pull request.

## The pull request

- Title: `usage review YYYY-MM-DD: <the main change>`. Label: `usage-review`.
- Body:
  - the numbers that led to each change (aggregates only)
  - what you expect to move next week, and by how much
  - what you looked at and chose not to change
- **Never put site domains, URLs or anything identifying a user in the pull request**, nor in commits or files. The repo is public.
- Move backlog items you fixed out of the backlog in the same pull request.

## Backlog (from field runs)

- Tokens grow with the number of agent steps times the context size, not with what a step does. In one multi-page rebuild, 629 steps at about 200k tokens of context each made up almost all of the 122M cached tokens read. The skill now asks for one compare per round over all viewports, fixing every row before comparing again, and cropped screenshots; check in the numbers (requests per finished rebuild, tokens per rebuild) whether that held.
- `roto share` finds each section's DOM path before it scrolls, then uses the path again after scrolling to hide fixed pieces around the section for its screenshot. If the page inserts an element at the start of `<body>` meanwhile, the wrong element is treated as the section (the same shift `roto measure` had, fixed there by holding each section as a live element).
- `roto assets --storage-state` opens the page signed in, but downloads the files it finds without the sign-in cookies, so images served only to signed-in users fail to download.
