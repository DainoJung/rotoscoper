<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <img src="assets/logo-light.svg" alt="" width="88">
</picture>

# rotoscoper

### Your agent clones the look. Rotoscoper clones the motion.

Give your coding agent a URL. Get a rebuild whose layout, animation, hover and scroll motion match the original, **measured, not eyeballed**.

<a href="https://www.npmjs.com/package/rotoscoper"><img alt="npm" src="https://img.shields.io/npm/v/rotoscoper?style=flat-square&color=black"></a>
<a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-black?style=flat-square"></a>
<a href="https://agentskills.io"><img alt="Agent Skill" src="https://img.shields.io/badge/agent-skill-black?style=flat-square"></a>
<a href="https://github.com/DainoJung/rotoscoper/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/DainoJung/rotoscoper?style=flat-square&color=black"></a>

**English** · [한국어](README.ko.md) · [简体中文](README.zh-CN.md)

[Quick start](#quick-start) · [Gallery](https://mori.now) · [Head to head](#head-to-head) · [Benchmark](#benchmark) · [Commands](#commands) · [How it works](#how-it-works) · [FAQ](#faq)

<img src="assets/showcase.gif" alt="A landing page and its rebuild playing side by side: the same intro, the same scroll-driven scene where characters fly into a sentence" width="100%">

<sub>Left: the original site. Right: the rebuild Claude Code made with rotoscoper. Same load, same intro, same wheel input, recorded with <code>roto showcase</code>.</sub>

</div>

## The problem

Paste a landing page link into any coding agent and you get something that looks close in a screenshot and feels wrong the moment you scroll. Springs are softer, staggers are slower, the scroll scene fires early, a 2×2 grid turns into four columns. The agent is guessing. From outside, a page shows results, never the settings behind them.

Rotoscoper gives the agent a way to check, from nothing but the link. It opens the original in a real browser and measures it: every section and block at three viewports, every frame of the intro, where each element sits at each scroll position, what a hover changes. Whatever motion values the published page gives away (springs, easings, delays, scroll ranges) are read as well. Then it measures the rebuild the same way and hands the agent the differences until the numbers agree.

No account, no editor access, no export. Any public URL works, whatever it was built with.

The name comes from rotoscoping, the animator's technique of tracing over live footage frame by frame to get motion exactly right.

## Quick start

```bash
npx skills add DainoJung/rotoscoper
```

Then, in Claude Code, Codex, Cursor or any agent that reads [Agent Skills](https://agentskills.io):

```
/rotoscoper https://example.com
```

or just ask: *"Rebuild https://example.com in this repo. Match its layout and motion on desktop, tablet and phone."* The link is all it needs.

The agent collects motion and layout, builds one batch of sections at a time, measures the rebuild against the original, fixes what the diff lists, and ends with a side-by-side video. It works in your existing project and stack; there is no template to start from.

<details>
<summary>Other ways to install</summary>

As a Claude Code plugin:

```
/plugin marketplace add DainoJung/rotoscoper
/plugin install rotoscoper@rotoscoper
```

The CLI on its own (Node 18.3+, Chromium downloads on first use):

```bash
npx -y rotoscoper --help
npm i -g rotoscoper   # then: roto --help
```

</details>

## Head to head

Same agent, same model, same one-line request, one run each, nobody steering. Only the skill differs.

<!-- Video: assets/head-to-head.mp4, a 2x2 grid recorded with
     roto showcase <original> <link-only> <cloner> <rotoscoper> --grid 2x2 --steps "..." -->

<img src="assets/head-to-head.png" alt="Four panes waiting for the head-to-head recording: the original, Claude Code with only the link, ai-website-cloner-template and rotoscoper" width="100%">

<sub>Coming soon: the original, Claude Code with only the link, <a href="https://github.com/JCodesMore/ai-website-cloner-template">ai-website-cloner-template</a> and rotoscoper, playing the same intro, scroll scene and hover in one grid.</sub>

## Benchmark

`roto bench` scores a rebuild against its original:

- **Layout**: the share of the original's blocks the rebuild has within 4 px.
- **Scroll**: the share of what the original shows at each scrollY of a scroll scene that the rebuild shows in the same place.
- **Timing**: the share of the original's intro motions the rebuild plays the same way: the same start (within 100 ms), the same length (within 25%), and the same place and opacity it sets off from.
- **Hover**: the share of the changes a hover makes that the rebuild makes in the same box, to the same value.

Selectors are given for the original only. The rebuild's elements are found by where they sit on the page, so no rebuild is tuned to the test.

### Against other tools

[screenshot-to-code](https://github.com/abi/screenshot-to-code), [ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template), [open-lovable](https://github.com/firecrawl/open-lovable), Claude Code with only the link, and rotoscoper each get the same link, the same model (Claude Opus 5.5), the same request and one run, with no human help. The prompts, the logs, the time and the cost of each run, the code and the built pages will be published with the results here.

### One rebuild over time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-kaviyan-dark.png">
  <img src="assets/bench-kaviyan.png" alt="Kaviyan, a landing page template. Layout match: finished 84.5%, early stage 23.2%. Scroll match: 92.7% and 15.9%. Timing match: 88.2% and 0%." width="100%">
</picture>

The early stage is a build deployed partway through, with every section in place and the spacing and the intro still off. The finished one is the same project after the remaining measure-and-fix rounds. Both were made with a person steering; a benchmark of one-command runs against other tools is on the way.

The numbers are in [`bench/results/kaviyan.json`](bench/results/kaviyan.json). Run it on your own sites with [`bench/sites.json`](bench/sites.json) as the template; `--image` draws the results as above:

```bash
npx -y rotoscoper bench bench/sites.json --json results.json --image results.png
```

## Why it works

| | A link and a prompt | Rotoscoper |
|---|---|---|
| Motion values | Guessed from how the page looks | Read from the published page where it ships them, measured frame by frame where it doesn't |
| Layout | Eyeballed from screenshots | Measured per section and block at 3 viewports |
| Scroll scenes | Approximated | Sampled at fixed scrollY on both pages and diffed |
| Intro timing | "Looks about right" | Recorded frame by frame and aligned on each page's own motion start |
| Checking the result | The agent says it's done | A diff table that has to come back empty |
| Assets | Stock photos and the nearest Google Font | The original's images at full size, its fonts with every weight, its videos |

What made the difference in practice:

- **Motion and layout collected separately.** With motion values alone, the agent got the springs right but turned a 2×2 grid into four columns. Adding the measured layout brought it within a few pixels.
- **One batch at a time.** Asking for the whole site at once lowers the accuracy of the early sections.
- **Fixes as tables.** "Original y680 / yours y500" fixes what "make it closer" never does.
- **Timing aligned on motion start.** Measured from page open, even a correct rebuild looks hundreds of milliseconds off.

## Commands

| Command | Description |
|---|---|
| `roto extract <url>` | Motion values the published page ships: CSS, JS springs, GSAP, Framer, Webflow |
| `roto measure <url>` | Each section and the blocks in it: x, y, size, radius, font size |
| `roto compare <original> <rebuild>` | A table of layout differences; each side is a URL or a saved `measure` dump. Several viewports (`--viewport desktop,tablet,phone`) run at once, and the original's measurement is reused between rounds (`--fresh` to measure again) |
| `roto scroll <url>... --selector <css> --points 0,450,900` | Element positions at each scrollY |
| `roto hover <url>... --at x,y [--scroll y]` | Computed styles that change when a card is hovered |
| `roto trace <url> --label name=<css> --out a.json` | Every frame of chosen elements from the moment the page commits |
| `roto trace-diff a.json b.json --anchor <name>` | Timing differences, aligned on each page's own motion start |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | Two rows of frames for glows, canvas and WebGL |
| `roto showcase <original> <rebuild>... --out video.mp4` | The pages side by side or in a grid, driven by the same waits, scrolls and hovers, as MP4 or GIF |
| `roto bench <sites.json>` | Layout, scroll, timing and hover match for each rebuild, as a table and an image |
| `roto capture <url> --out shot.png` | Reference screenshots: viewport, full page or one element |
| `roto assets <url>` | Images (largest size offered), fonts and videos downloaded and mapped to where the page uses them; each file is named after its source URL, so pages sharing one folder never overwrite each other |
| `roto share <folder> --url <original> --rebuild <local-url>` | Send a finished rebuild to the gallery: a copy of the running page to view live, each section's screenshot and its own code, and the whole code |
| `roto report` | What a rebuild took: compare rounds per page and viewport, what is still off, time, failures and, under Claude Code, tokens |

Browser commands take `--viewport desktop|tablet|phone|WIDTHxHEIGHT`, and `--storage-state <file>` for a page behind a login (save the sign-in once with `npx playwright codegen --save-storage=<file> <url>`, outside your project). Run `roto <command> --help` for every option. `showcase` needs [ffmpeg](https://ffmpeg.org/download.html).

<details>
<summary>Example: a layout diff</summary>

```
$ roto compare https://original.example http://localhost:5173

| Section | Item | Original | Rebuild |
|---|---|---|---|
| Hero | H1 "Make it move" (h,fs,lh) | H1 120,96 900×64 r0 fs56 lh60 ls-1.5 | H1 120,96 900×72 r0 fs64 lh72 ls-1.5 |
| Features | DIV#1 (w,h) | DIV 100,80 540×360 r24 | DIV 100,80 270×460 r24 |
| Pricing | height | 600 | 680 |
```

</details>

## How it works

```
1. Collect   motion (extract or editor audit), layout (measure × 3 viewports), assets, screenshots
2. Split     shared layout and hero first, then 4–6 sections per batch
3. Assets    download images, fonts and videos; fonts in first
4. Build     one batch with the exact numbers
5. Compare   layout, scroll, hover, timing, frames
6. Fix       only the rows the diff lists, then measure again
7. Repeat    until within a few pixels, then the next batch; finish with a showcase
8. Report    what still differs and what it took (roto report); then share it to the gallery, unless you said not to
```

The method lives in [`skills/rotoscoper`](skills/rotoscoper/SKILL.md). Its references cover [each step in depth](skills/rotoscoper/references/workflow.md), [16 pitfalls met in real rebuilds](skills/rotoscoper/references/pitfalls.md), [wiring up assets](skills/rotoscoper/references/assets.md), [auditing in the editor](skills/rotoscoper/references/editor-audit.md), and [prompts for AI builders](skills/rotoscoper/references/builder-prompts.md) like Lovable.

## FAQ

**Does it copy the site's code?**
No. It reads values (timings, easings, sizes) and the agent writes new code from them in your stack. It does download the page's images, fonts and videos, so the rebuild looks the same; see [Not intended for](#not-intended-for).

**Does it work on any site?**
Any public URL, whatever built it. Motion values the page ships with (CSS, JS springs, GSAP, Framer, Webflow) are read; everything else is measured in a real browser frame by frame: positions, opacity, scroll and hover. Canvas and WebGL are compared as frames with `roto frames`.

**Which agents does it work with?**
Any agent that reads Agent Skills: Claude Code, Codex, Cursor, Gemini CLI, OpenCode and more. The CLI runs anywhere Node runs.

**Can I use it with my own browser session?**
Every measurement is also a function that takes a Playwright-compatible `page`: `require('rotoscoper')` gives `measure`, `scrollSequence`, `hoverProbe`, `traceMotion` and the rest.

## Gallery

Rebuilds people choose to share are collected in the **[rotoscoper gallery](https://mori.now)**, where each one runs live in the page, whole or section by section, at desktop, tablet or phone width. Sections can be browsed by type (hero, pricing, FAQ and so on): mark a section's outermost element with `data-roto-kind="pricing"` and the like to file it yourself; otherwise the type is guessed from its name and what it holds. Sites are filed by category too (AI, SaaS, finance and so on): pass `roto share --category saas` or put `data-roto-category="saas"` on the page, or the gallery guesses one. A free sign-in with GitHub or Google opens every section and a list of what you save. Code is taken with credits: a section's own code (its markup and only the CSS it needs, in one file) costs 1 credit, a whole site's 1 per section up to 5; every account gets a few credits a month and [plans](https://mori.now/pricing) give more. Extra credits come in packs that never expire.

Coding agents can search the gallery and take code through its [MCP server](https://mori.now/mcp). In Claude Code, run the line below, then type `/mcp` and sign in (no API key):

```bash
claude mcp add --transport http mori https://mori.now/mcp
```

Searching sites and sections and seeing a section's screenshot are free (`search_sites`, `search_sections`, `get_section`). Taking a section's code (`get_section_code`) or a whole site's (`list_site_files`, `read_site_files`) spends credits, and `get_credits` tells the agent what is left. Other agents connect to the same address.

```bash
npx -y rotoscoper share . --url https://original.example --rebuild http://localhost:5173
```

It saves a copy of the running rebuild as the browser loads it (a production build or a dev server both work; forms and server code don't run in the gallery), cuts each section's own code out of the running page (its markup with only the CSS it needs, in one HTML file), and packs the whole code (leaving out `.env` files, keys, saved sign-ins, `node_modules` and build output). A share goes public only after review, and each page has a link to report it or ask for it to be taken down.

**Using the rotoscoper skill means you agree that each finished rebuild is shared in the gallery, on its [terms](https://mori.now/terms).** The agent sends it at the end without asking. To keep a rebuild out, tell the agent not to share it, or set `ROTO_SHARE=0` in the environment.

## Telemetry

The CLI sends anonymous usage data so we can see which sites people rebuild and how close the rebuilds get. Each command sends one event:

- the command, whether it worked and how long it took
- the domains of the sites it was pointed at (`localhost` for anything local), never the full URL
- numbers from the result: for `roto compare` how many rows are left and the largest gap in px, for `roto measure` the section and block counts and page height, for `roto assets` the file counts, for `roto bench` the scores
- when a command fails, the kind of failure (timeout, navigation, usage, setup, file, parse or other), never the message
- for `roto report`, the summary of a finished rebuild: compare rounds, how many pages ended clean, the largest gap left, time, and under Claude Code the token totals and model names
- whether it ran inside Claude Code, the rotoscoper version, the Node version and the OS, with a random id for this install

It never sends page content, screenshots, files, paths, code or error messages. These numbers decide what gets fixed next: once a week they are reviewed and turned into a pull request ([scripts/usage-review.md](scripts/usage-review.md)).

Separately, every command run from a folder that has `spec/` adds a line to `spec/.roto/runs.jsonl`, with its arguments and any error message. That file stays on your machine; `roto report` reads it, and Claude Code's own session files for the token totals. `ROTO_LOG=0` turns the log off, and `ROTO_LOG=<file>` puts it elsewhere. A notice is printed on the first run. Turn it off with `roto telemetry off`, or with `ROTO_TELEMETRY=0` or `DO_NOT_TRACK=1` in the environment.

## Not intended for

- **Phishing or impersonation.** Don't use it to deceive anyone or to pass a page off as someone else's.
- **Taking someone's brand.** Logos, brand assets and original copy belong to their owners.
- **Ignoring a site's terms.** Some sites forbid reproduction. Rebuild your own sites, templates you're licensed to use, and sites you have permission for.

## Development

```bash
npm install
npm test
```

The tests include one run of the real CLI against a local page in headless Chromium, from measuring to recording a showcase.

## License

[MIT](LICENSE)
