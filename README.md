# rotoscoper

<p>
  <a href="https://www.npmjs.com/package/rotoscoper"><img alt="npm" src="https://img.shields.io/npm/v/rotoscoper?style=flat-square&color=black"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-black?style=flat-square"></a>
  <img alt="Node 18.3+" src="https://img.shields.io/badge/node-%E2%89%A518.3-black?style=flat-square">
  <a href="https://agentskills.io"><img alt="Agent Skill" src="https://img.shields.io/badge/agent-skill-black?style=flat-square"></a>
</p>

Give your coding agent a URL and get a rebuild whose layout, animation, hover and scroll motion match the original **by measurement, not by eye**.

Works with Claude Code, Codex, Cursor, Gemini CLI and any agent that reads [Agent Skills](https://agentskills.io).

Ask an agent to "make it like this site" and you get something close that still feels off. Springs are softer, staggers are slower, a 2×2 grid turns into four columns, a card tilts 8° instead of 4°. This project gives the agent a method and the instruments for it. It reads the motion values out of the site's code, measures the layout in a real browser, and diffs the rebuild against the original until they agree within a few pixels.

The name comes from rotoscoping, the animator's technique of tracing over live footage frame by frame to get motion exactly right.

## Highlights

- **Motion values from a URL alone.** Framer appear effects and hover variants, CSS keyframes and transitions, GSAP tweens and ScrollTriggers, Webflow interactions and JS springs are read straight from the published HTML, CSS and JS.
- **Layout measured, not guessed.** Every section and block gets its x, y, size, radius, font size, line height and letter spacing, at desktop, tablet and phone.
- **Diffs that hold when the DOMs differ.** Sections are aligned like a text diff and blocks are paired by position and size, so one missing section or a `DIV` that became an `IMG` doesn't throw off the rest.
- **Timing compared from each page's own motion start**, not from page load, so a correct rebuild doesn't look 300 ms late.
- **Scroll, hover and frame-by-frame checks** for sticky stages, hover states, glows, canvas and WebGL.
- **No copied images.** Every image is regenerated at the original's exact size, crop and role, including the pre-blurred copies behind glass panels.
- **One CLI with its own browser.** Headless Chromium comes with it, so your agent doesn't need a browser tool.

## Quick start

### As an agent skill (recommended)

```bash
npx skills add DainoJung/rotoscoper
```

In Claude Code you can also install it as a plugin:

```
/plugin marketplace add DainoJung/rotoscoper
/plugin install rotoscoper@rotoscoper
```

Then ask your agent:

```
Rebuild https://example.com in this repo. Match its layout and motion on desktop, tablet and phone.
```

The skill takes it from there. It collects motion and layout, builds one batch of sections at a time, measures the rebuild against the original, and fixes it until the numbers match. It tracks progress in `spec/PROGRESS.md`, so a long run can resume where it stopped.

### As a CLI

```bash
npx -y rotoscoper measure https://example.com
```

Or install it once and use the short name:

```bash
npm i -g rotoscoper
roto --help
```

Requires Node.js 18.3+. Chromium downloads on first use. `roto img` also needs [ffmpeg](https://ffmpeg.org/download.html) and an image generator.

## Commands

| Command | Description |
|---|---|
| `roto extract <url>` | Motion values from the published HTML, CSS and JS, as a markdown audit |
| `roto measure <url>` | Each section and the blocks in it: x, y, size, radius, font size |
| `roto compare <original> <rebuild>` | A table of layout differences; each side is a URL or a saved `measure` dump |
| `roto scroll <url>... --selector <css> --points 0,450,900` | Element positions at each scrollY |
| `roto hover <url>... --at x,y [--scroll y]` | Computed styles that change when a card is hovered |
| `roto trace <url> --label name=<css> --out a.json` | Every frame of chosen elements from the moment the page commits |
| `roto trace-diff a.json b.json --anchor <name>` | Timing differences, aligned on each page's own motion start |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | Two rows of frames, side by side, for effects geometry can't measure |
| `roto capture <url> --out shot.png [--full \| --section <css>]` | Reference screenshots |
| `roto images <url> [--section <css>]` | Every image a section uses, with its size, crop and role |
| `roto img plan \| gen \| derive` | Replacement images planned, generated and fitted to the exact size |

Browser commands take `--viewport desktop|tablet|phone|WIDTHxHEIGHT` and `--wait <ms>`. Run `roto <command> --help` for every option.

<details>
<summary>Example: a layout diff</summary>

```
$ roto compare https://original.example http://localhost:5173 --viewport desktop

| Section | Item | Original | Rebuild |
|---|---|---|---|
| Hero | H1 "Make it move" (h,fs,lh) | H1 120,96 900×64 r0 fs56 lh60 ls-1.5 | H1 120,96 900×72 r0 fs64 lh72 ls-1.5 |
| Features | DIV#1 (w,h) | DIV 100,80 540×360 r24 | DIV 100,80 270×460 r24 |
| Pricing | height | 600 | 680 |
```

</details>

## How it works

| What | Where it comes from | Why |
|---|---|---|
| **Motion** (springs, beziers, delays, staggers, hover states, scroll ranges) | The site's code via `roto extract`, or the editor's AI when you have editor access | From outside, a screen shows results, never the settings behind them |
| **Layout** (section heights, block x/y/w/h, radius, type) | The live site, measured in a browser at three viewports | Code and audits carry motion but rarely the final layout |
| **Images** | Generated at the same size, crop and role | Photos belong to their authors; size and composition are what the layout needs |
| **Checks** | Both pages under the same viewport, scrollY, hover state and motion start | An agent's "done" and the actual result often differ |

```
1. Collect   motion (extract or editor audit), layout (measure × 3 viewports), images, screenshots
2. Split     shared layout and hero first, then 4–6 sections per batch
3. Images    plan → generate → fit to size → derive blurred and mobile copies
4. Build     one batch with the exact numbers
5. Compare   layout, scroll, hover, timing, frames
6. Fix       only the rows the diff lists, then measure again
7. Repeat    until within a few pixels, then the next batch
```

The method lives in [`skills/rotoscoper`](skills/rotoscoper/SKILL.md). Its references cover [each step in depth](skills/rotoscoper/references/workflow.md), [pitfalls met in real rebuilds](skills/rotoscoper/references/pitfalls.md), [writing image prompts](skills/rotoscoper/references/images.md), [auditing in the editor](skills/rotoscoper/references/editor-audit.md), and [prompts for AI builders](skills/rotoscoper/references/builder-prompts.md) like Lovable.

### What made the difference in practice

- **Motion and layout collected separately.** With only an editor audit, the agent got the motion right but turned a 2×2 grid into four columns and set the title a step larger. Adding the measured layout brought it within a few pixels.
- **One batch at a time.** Asking for the whole site at once lowers the accuracy of the early sections.
- **Fixes as tables.** "Original y680 / yours y500" fixes what "make it closer" never does.
- **Scroll scenes sampled by scrollY.** Positions at 0/450/900/… turn a scroll scene's timing into numbers.
- **Timing aligned on motion start.** Measured from page open, even a correct rebuild looks hundreds of milliseconds off.

## FAQ

**Does it copy the site's code?**
No. It reads values (timings, easings, sizes) and the agent writes new code from them. Images are regenerated, never downloaded or used as references.

**Which sites work best?**
Framer, hand-written CSS and GSAP sites give the most complete motion values. Webflow gives interaction counts with details in its JSON. Canvas and WebGL give almost nothing as values; `roto trace` and `roto frames` show them frame by frame instead.

**Do I need an image generator?**
Only for `roto img gen`. The default is [image-use](https://github.com/leeguooooo/image-use), and any CLI works through `IMG_GEN_CMD`. Without one, the agent uses placeholders of the planned size.

**Can I use it with my own browser session?**
Every measurement is also a function that takes a Playwright-compatible `page`: `require('rotoscoper')` gives `measure`, `scrollSequence`, `hoverProbe`, `traceMotion` and the rest.

**Why a skill and not an MCP server?**
What makes a rebuild match is the order of the work: what to collect, how to split it, when to measure. A skill carries that method, and the CLI does the measuring. An MCP server would give an agent the instruments without the method.

## Development

```bash
npm install
npm test
```

The tests include one run of the real CLI against a local page in headless Chromium.

## License

[MIT](LICENSE)
