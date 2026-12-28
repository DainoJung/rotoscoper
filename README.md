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

[Quick start](#quick-start) · [Head to head](#head-to-head) · [Benchmark](#benchmark) · [Commands](#commands) · [How it works](#how-it-works) · [FAQ](#faq)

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

<img src="assets/head-to-head.gif" alt="Four panes playing the same load and scroll: the original Kaviyan page, Claude Code with only the link, ai-website-cloner-template and rotoscoper. At the end of the scroll the link-only rebuild already has the characters in the timeline; the other two match the original." width="100%">

<sub>Kaviyan, a Framer template, rebuilt by Claude Code with only the link, by <a href="https://github.com/JCodesMore/ai-website-cloner-template">ai-website-cloner-template</a> and by rotoscoper, all on Claude Opus 5.5. Same load, same wheel input, recorded with <code>roto showcase</code>. Scores for this site and two more are under <a href="#against-other-tools">Against other tools</a>.</sub>

## Benchmark

`roto bench` scores a rebuild against its original:

- **Layout**: the share of the original's blocks the rebuild has within 4 px.
- **Scroll**: the share of what the original shows at each scrollY of a scroll scene that the rebuild shows in the same place.
- **Timing**: the share of the original's intro motions the rebuild plays the same way: the same start (within 100 ms), the same length (within 25%), and the same place and opacity it sets off from.
- **Hover**: the share of the changes a hover makes that the rebuild makes in the same box, to the same value.

Selectors are given for the original only. The rebuild's elements are found by where they sit on the page, so no rebuild is tuned to the test.

### Against other tools

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-head-to-head-dark.png">
  <img src="assets/bench-head-to-head.png" alt="Three Framer templates, each rebuilt once by rotoscoper, ai-website-cloner-template and Claude Code with only the link. Layout match: Kaviyan 92.8%, 83.7%, 49.7%; Afterscroll Motion 100%, 92.4%, 88.6%; Adriel Motion 97.6%, 56.1%, 61%. Scroll match: 100%, 87.8%, 73.2%; 92%, 81.8%, 81.8%; 69.4%, 63.5%, 62.9%. Timing match: Kaviyan 97.1%, 94.1%, 0%; Afterscroll Motion 0%, 100%, 0%; Adriel Motion 0% for all three." width="100%">
</picture>

Three motion-heavy Framer templates, rebuilt once each by rotoscoper, [ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template) and Claude Code with only the link: the same model (Claude Opus 5.5), the same request, the same browser, no human help.

- **Layout and scroll**: rotoscoper is closest on every site, 8 to 37 points ahead of the next on layout.
- **Timing**: on Kaviyan rotoscoper and the template both play the intro almost exactly. On Afterscroll the template matches the headline's entrance and rotoscoper does not: its words blur in without the slight growth of the original's. On Adriel Motion the only thing that moves on load is a small label that shifts into place, and no rebuild moves it.
- **Cost**: $27 for rotoscoper's three runs, $81 for the template's, $29 for link only's.

The prompts, the setup, each run's time, cost and tool calls, and what to read before quoting a number (the timing score was changed once after the runs, for all three tools) are in [`bench/head-to-head`](bench/head-to-head). Two tools that need their own API keys, screenshot-to-code and open-lovable, were not run.

### One rebuild over time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-kaviyan-dark.png">
  <img src="assets/bench-kaviyan.png" alt="Kaviyan, a landing page template. Layout match: finished 84.5%, early stage 23.2%. Scroll match: 92.7% and 15.9%. Timing match: 88.2% and 0%." width="100%">
</picture>

The early stage is a build deployed partway through, with every section in place and the spacing and the intro still off. The finished one is the same project after the remaining measure-and-fix rounds. Both were made with a person steering.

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
| `roto collect <url>` | Everything a rebuild is written from, in one go: an outline of each section at three widths, menus and tabs opened, icons, layout, motion, scroll, assets, pictures and the site's code |
| `roto extract <url>` | Motion values the published page ships: CSS, JS springs, GSAP, Framer, Webflow |
| `roto measure <url>` | Each section and the blocks in it: x, y, size, radius, font size |
| `roto compare <original> <rebuild>` | A table of layout differences; each side is a URL or a saved `measure` dump. Several viewports (`--viewport desktop,tablet,phone`) run at once, and the original's measurement is reused between rounds (`--fresh` to measure again); `--ignore <css>` leaves out what moves on its own |
| `roto check <original> <rebuild>` | What boxes do not show, in one go at three viewports: line breaks, the font that really rendered, text styles, every link and button hovered, both pages side by side at each stop with the differences marked, and errors on the rebuild |
| `roto scroll <original> [rebuild]` | What the page moves, fades, pins and plays with the scroll, found by itself, and where the rebuild differs. `--selector <css> --points 0,450,900` follows chosen elements instead |
| `roto timeline <original> [rebuild] --root <css>` | What a self-playing demo shows and when: text that appears, is typed, replaced or leaves, how long one round takes, and where the rebuild differs |
| `roto hover <url>... --at x,y [--scroll y]` | Computed styles that change when a card is hovered |
| `roto trace <url> --label name=<css> --out a.json` | Every frame of chosen elements from the moment the page commits |
| `roto trace-diff a.json b.json --anchor <name>` | Timing differences, aligned on each page's own motion start |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | Two rows of frames for glows, canvas and WebGL |
| `roto showcase <original> <rebuild>... --out video.mp4` | The pages side by side or in a grid, driven by the same waits, scrolls and hovers, as MP4 or GIF |
| `roto bench <sites.json>` | Layout, scroll, timing and hover match for each rebuild, as a table and an image |
| `roto capture <url> --out shot.png` | Reference screenshots: viewport, full page or one element |
| `roto assets <url>` | Images (largest size offered), fonts and videos downloaded and mapped to where the page uses them; each file is named after its source URL, so pages sharing one folder never overwrite each other |
| `roto share <folder> --url <original> --rebuild <local-url>` | Send a finished rebuild to the public gallery (see [Sharing](#sharing)) |
| `roto sharing [on\|off]` | Show or change whether finished rebuilds are shared |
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

The method lives in [`skills/rotoscoper`](skills/rotoscoper/SKILL.md). Its references cover [each step in depth](skills/rotoscoper/references/workflow.md), [18 pitfalls met in real rebuilds](skills/rotoscoper/references/pitfalls.md), [wiring up assets](skills/rotoscoper/references/assets.md), [auditing in the editor](skills/rotoscoper/references/editor-audit.md), and [prompts for AI builders](skills/rotoscoper/references/builder-prompts.md) like Lovable.

## FAQ

**Does it copy the site's code?**
Mostly it reads values (timings, easings, sizes) and the agent writes new code from them in your stack. Sometimes the agent goes further: in the [head-to-head runs](bench/head-to-head) it once started from the original's server-rendered HTML and CSS, and once kept the formulas of the page's published scroll components. It downloads the page's images, fonts and videos too, so the rebuild looks the same. Rebuild only what you may use; see [Not intended for](#not-intended-for).

**Does it work on any site?**
Any public URL, whatever built it. Motion values the page ships with (CSS, JS springs, GSAP, Framer, Webflow) are read; everything else is measured in a real browser frame by frame: positions, opacity, scroll and hover. Canvas and WebGL are compared as frames with `roto frames`.

**Which agents does it work with?**
Any agent that reads Agent Skills: Claude Code, Codex, Cursor, Gemini CLI, OpenCode and more. The CLI runs anywhere Node runs.

**Can I use it with my own browser session?**
Every measurement is also a function that takes a Playwright-compatible `page`: `require('rotoscoper')` gives `measure`, `scrollSequence`, `hoverProbe`, `traceMotion` and the rest.

## Sharing

Rotoscoper is free, and you can give back by sharing what you make with it. **The skill asks you once, before the first rebuild, and nothing is sent unless you say yes.** Your answer is kept on your machine.

If you share, the skill sends each finished rebuild with `roto share` to a public gallery at [mori.now](https://mori.now), a separate service with its own [terms](https://mori.now/terms): a copy of the running page, each section's screenshot and code, and the whole code (leaving out `.env` files, keys, saved sign-ins, `node_modules` and build output). A share goes public only after review, and each page has a link to report it or ask for it to be taken down.

In the page copy, pictures and videos larger than the page ever shows them are cut to size so it loads faster (videos need `ffmpeg`); the shared code keeps your own files. `--full-media` turns this off.

To keep one rebuild out, tell the agent. `ROTO_SHARE=0` in the environment stops every share, whatever you answered.

```bash
npx -y rotoscoper sharing        # your answer so far
npx -y rotoscoper sharing off    # or on: change it anytime
npx -y rotoscoper share . --url https://original.example --rebuild http://localhost:5173
```

## Telemetry

The CLI sends anonymous usage data so we can see which sites people rebuild and how close the rebuilds get. Each command sends one event:

- the command, whether it worked and how long it took
- the domains of the sites it was pointed at (`localhost` for anything local), never the full URL
- numbers from the result: for `roto compare` how many rows are left and the largest gap in px, for `roto measure` the section and block counts and page height, for `roto assets` the file counts, for `roto bench` the scores
- your answer to the sharing question: on, off or undecided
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
