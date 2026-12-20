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

- `roto assets` names files `image-N` in load order. Two runs into one folder overwrite each other's files, and a re-run renames every file. Names should come from the source URL, for example a short hash.
- `roto measure` scrolls the whole page inside one `page.evaluate`, which times out (CDP) on very long pages, such as a 200,000px list. It should scroll from outside, step by step.
- `roto measure` stores each section's DOM path up front. When the page inserts an element at the start of `<body>` during the scroll, the paths shift and later sections are lost. It should look each section up again just before measuring it.
- Pages behind a login can't be measured, since the headless browser is logged out. The workaround was running `measureSection` in the user's own browser. A `--storage-state <file>` or a `--cdp <endpoint>` option would cover it.
- `roto compare` doesn't report where a section starts (its y), only its height and the blocks inside it.
- `roto compare` pairs a hero's round button with the image layer under it and reports a radius difference that isn't there.
- `roto compare <url> <url>` measures the original again on every round, and that is about half of compare's time on a slow site. The skill should measure each original once per viewport into spec/ and compare the rebuild against that file; or compare could cache the original's dump for the session.
- `roto trace` on a heavy original took 9 minutes once (two 3.5 s recordings). The warm load and the recorded load need a time limit and a clear message.
- Tokens grow with the number of agent steps times the context size, not with what a step does. In one multi-page rebuild, 629 steps at about 200k tokens of context each made up almost all of the 122M cached tokens read. The skill should push checks into one command per round (all viewports and pages at once, a summary on stdout and the full table in a file), and should scale or crop screenshots before reading them. Full-page PNGs were the largest things read into context.
