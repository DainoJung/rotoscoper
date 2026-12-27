# Head to head: three ways to rebuild a site, one run each

Three motion-heavy landing pages, three ways of rebuilding them, one unattended Claude Code run for each pair. Run on 26–27 December 2026.

![Scores](../../assets/bench-head-to-head.png)

## What ran

| | Started with | Request |
|---|---|---|
| **Rotoscoper** | an empty repo with the skill in `.claude/skills/rotoscoper` (rotoscoper 0.15.0, the CLI from npm) | `/rotoscoper Rebuild <url> in this repo. Match its layout and motion on desktop, tablet and phone.` |
| **ai-website-cloner-template** | a fresh clone of [the template](https://github.com/JCodesMore/ai-website-cloner-template) at `d0aa509`, `npm install` done | `/clone-website Rebuild <url> in this repo. Match its layout and motion on desktop, tablet and phone.` |
| **Claude Code, link only** | an empty repo | `Rebuild <url> in this repo. Match its layout and motion on desktop, tablet and phone.` |

Every run got the same setup:

- Claude Code 2.1.358, `claude-opus-5-5`, default effort, `claude -p` with permissions skipped.
- A separate Claude config folder and `--setting-sources project`, so no user skills, plugins, hooks, memory or CLAUDE.md reached any run. The only skill or command each run could see was its own.
- The same browser for all three: the Playwright MCP server, headless (`mcp.json`).
- The same line appended to the system prompt: nobody is watching, decide for yourself and finish; serve on your own port; leave a `RUN.md` (`prompts/` has every prompt as sent).
- The three runs for a site ran at the same time on one machine; the sites ran one after another (`run.sh`, `queue.sh`).
- `ROTO_SHARE=0` and `ROTO_TELEMETRY=0`, so nothing was sent to the gallery or counted in usage data.

Nobody touched a run once it started. Each rebuild was then built and served the way its `RUN.md` said, and scored with `roto bench bench.json` at 1440×900.

## The sites

Public Framer template previews, picked because each has an intro, a pinned scroll scene and a few hundred moving parts: the kind of page rotoscoper is for. All three are templates, not companies' sites.

- [Kaviyan](https://kaviyan.framer.website): a scroll scene where plush characters fly into a sentence and then drop into a timeline. Rotoscoper has been developed against this page before (see the main README), so it is not a cold test for it.
- [Afterscroll Motion](https://afterscroll.framer.website): images that gather into a tunnel and scatter as you scroll.
- [Adriel Motion](https://adrielmotion.framer.website): a pinned hero reel that the work images pass over.

[Dossier](https://dossier.framer.website) was also a candidate. It was dropped before any run because the page moves its own scroll position after every stop, so the same scrollY never shows the same thing twice and the scroll score would be noise for every tool.

## Results

| Site | Rebuild | Layout | Scroll | Timing | Time | Cost |
|---|---|---|---|---|---|---|
| Kaviyan | Rotoscoper | **92.8%** | **100%** | **97.1%** | 57 min | $10.98 |
| | ai-website-cloner-template | 83.7% | 87.8% | 94.1% | 47 min | $41.89 |
| | Claude Code, link only | 49.7% | 73.2% | 0% | 41 min | $13.86 |
| Afterscroll Motion | Rotoscoper | **100%** | **92%** | 0% | 16 min | $4.18 |
| | ai-website-cloner-template | 92.4% | 81.8% | **100%** | 19 min | $7.56 |
| | Claude Code, link only | 88.6% | 81.8% | 0% | 13 min | $4.07 |
| Adriel Motion | Rotoscoper | **97.6%** | **69.4%** | 0% | 53 min | $11.80 |
| | ai-website-cloner-template | 56.1% | 63.5% | 0% | 68 min | $31.08 |
| | Claude Code, link only | 61% | 62.9% | 0% | 36 min | $11.07 |

Cost is what Claude Code reports at API list prices, subagents included. Time runs from the prompt to the run's final answer. `results.json` has the raw numbers.

What the numbers say:

- **Layout**: rotoscoper is closest on all three sites, 8 to 37 points ahead of the next.
- **Scroll**: rotoscoper is closest on all three, 6 to 12 points ahead of the next.
- **Timing**: split. On Kaviyan rotoscoper and the template both play the intro almost exactly. On Afterscroll the template gets every word of the headline right and rotoscoper none, by the measure below. On Adriel Motion all three score 0% for one small label (below).
- **Cost**: rotoscoper's three runs cost $27 together, the template's $81 and link only's $29.

## Read these before quoting a number

**The timing score is strict, and on Afterscroll it is stricter than the eye.** It counts an element only if its start, length and starting place, size and opacity all match. The headline words on Afterscroll blur in while growing slightly; rotoscoper's and link only's grow nothing, so every word fails, though frame by frame the four pages look almost the same:

![Afterscroll's first three seconds on each page](frames/afterscroll-intro.jpg)

**The scoring was changed once, after the runs, and applied to all of them.** In the first scoring, Adriel Motion's "intro" was the cookie notice sliding up, the spinning "scroll down" badge and a block that jumps into place as the page loads; the hero itself does not move. Rotoscoper left the cookie notice out and scored 0%, the template copied it and scored 80%. `roto bench` now leaves out cookie and consent notices, and loops still moving at the end of the trace, whose length can't be measured. What is left on Adriel Motion is one small "Scroll to explore" label that shifts into place as the page loads, by a different amount on each load (722 px in one measurement, 36 px in the next). None of the three rebuilds moves it, so all three score 0%; read it as "no intro to compare". The scores from before the change are in `results-before-scoring-fix.json`. Timing moved; layout and scroll came out the same on measuring again, except the template's Kaviyan layout (84% to 83.7%) and timing (91.2% to 94.1%), within the run-to-run spread.

![Adriel Motion's first three seconds on each page](frames/adriel-intro.jpg)

The link-only run on Adriel Motion added an entrance the original does not have (the headline blurs in and the image slides in). The timing score only looks at what the original moves, so it does not count against it.

**Hover is not scored.** Most hovers found on these pages were the cookie notice's buttons, Framer's "Get Free Theme" badge and links in a closed menu, and the cookie notice covered the real ones in some loads and not others.

**Rotoscoper does not always write the markup itself.** On Kaviyan the rotoscoper run took the original's server-rendered HTML and CSS, removed Framer's scripts and wrote the motion in new JavaScript. On Afterscroll it read the scroll components' published source and kept their formulas. On Adriel Motion it built the page from measurements. The template wrote React components on all three; link only wrote its own HTML.

**One run each.** The same run twice gives different code and different scores. Three sites and one run each say which way the differences lean, not by exactly how much.

**Two other tools were planned and not run.** [screenshot-to-code](https://github.com/abi/screenshot-to-code) and [open-lovable](https://github.com/firecrawl/open-lovable) each need their own API keys (open-lovable also a Firecrawl key) and run outside Claude Code, so they could not get the same setup.

**One run had to be stopped by hand.** The link-only run on Afterscroll finished its answer after 13 minutes, then kept restarting its preview server and did not exit. It was stopped 72 minutes in; its time is counted to its answer.

## What is here

| | |
|---|---|
| `bench.json` | the `roto bench` config (the rebuild URLs are the local servers they ran on) |
| `results.json`, `results-before-scoring-fix.json` | the scores |
| `prompts/` | each run's prompt and system-prompt line, as sent |
| `logs/` | each run's messages and tool calls, tool results left out |
| `run.sh`, `queue.sh`, `mcp.json` | how the runs were started |
| `frames/` | the first three seconds of each page, side by side |

The rebuilt sites are not published: they hold the templates' images, fonts and text, which are not ours to hand out.
