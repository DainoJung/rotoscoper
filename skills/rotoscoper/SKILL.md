---
name: rotoscoper
description: Rebuild a website so its layout, animation, hover and scroll motion match the original by measurement, not by eye. Use when asked to clone, replicate, recreate or "make it like" a site from its URL, or to make a rebuild's spacing, motion or timing match an original.
---

# Rotoscoper

A rebuild made by eye gets close and still feels wrong: spring strength, delays and staggers, hover angles and colours, scroll stages, card sizes and column counts drift. Close that gap with numbers. Read the motion values from the site's code, measure the layout in a real browser, build one batch at a time, and diff the rebuild against the original until they match within a few pixels.

## The CLI

Every measurement runs through one CLI with its own headless Chromium. It needs Node 18.3+, and Chromium downloads on first use. Below, `roto` means:

```bash
npx -y rotoscoper@latest <command>
```

The CLI sends anonymous usage data (the command, the sites' domains, numbers such as compare rows and bench scores, the kind of a failure, the answer to the sharing question, and from `roto report` the rounds, time and token totals; never page content, code, paths or error messages). The first run prints a notice: pass it on to the user once, with how to turn it off (`roto telemetry off` or `ROTO_TELEMETRY=0`).

| Command | Gives |
|---|---|
| `roto collect <url>` | Start here: everything a rebuild is written from, in one go (1–3 minutes). An outline of each section with every box, style and text at three widths in one file, menus, tabs and questions opened, icons, hover rules, layout, motion, scroll scenes, assets, pictures and the site's code. `spec/collect.md` is the index, and names what would spoil a comparison: a popup on a timer, a page that differs between visits |
| `roto extract <url>` | Motion values from the published HTML, CSS and JS: Framer appear effects and hover variants, CSS keyframes and transitions, GSAP tweens and ScrollTriggers, Webflow interactions, JS springs |
| `roto measure <url>` | Each section and the blocks in it: x, y, size, radius, font size, line height, letter spacing, weight and variable-font axes |
| `roto compare <original> <rebuild>` | A table of every layout difference; each side is a URL or a saved `measure` dump. `--viewport desktop,tablet,phone` does all three at once; the original's measurement is reused for 12 hours (`--fresh` measures it again); `--ignore <css>` leaves out what moves on its own, such as a rotating deck |
| `roto check <original> <rebuild> --out spec/check` | What boxes do not show, in one go at all three viewports (about a minute): line breaks, the font that really rendered, size, weight, spacing and colour of every text; every link and button hovered; both pages side by side at each stop, worst first, differences in red and what moves by itself in blue; errors, failed requests and sideways scroll. The original is looked at once and reused |
| `roto scroll <original> [rebuild]` | What the page moves, fades, pins and plays (video time) with the scroll, found by itself: over which scrollY and from what to what, where the page settles by itself (scroll snap), and where the rebuild is furthest off. `--from`, `--to` and `--step` look closer at one stretch; `--selector <css> --points 0..3000/150` follows chosen elements |
| `roto timeline <original> [rebuild] --root <css>` | What a self-playing demo (a chat, a terminal, a rotating headline) shows and when: text that appears, is typed, replaced or leaves, how long one round takes, and where the rebuild differs. With `--do` for a demo behind a tab |
| `roto hover <url>... --at x,y --scroll <y>` | Computed styles that change when the card under that point is hovered |
| `roto trace <url> --label name=<css> --out a.json` | Every frame of the chosen elements from the moment the page commits |
| `roto trace-diff a.json b.json --anchor <name>` | Timing differences, with both recordings aligned on their own motion start |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | Two rows of frames for effects geometry cannot measure: glows, canvas, WebGL |
| `roto capture <url> --out shot.png [--full \| --section <css>]` | Reference screenshots |
| `roto showcase <original> <rebuild> --out showcase.mp4` | Both pages recorded side by side with the same load, scrolls and hovers (`--steps`), as MP4 or GIF |
| `roto assets <url>` | The page's images (largest size offered), fonts and videos downloaded, each mapped to where and how the page uses it |
| `roto share <folder> --url <original> --rebuild <local-url>` | The finished rebuild sent to the public gallery: a copy of the running page to view live, section screenshots, the code |
| `roto sharing [on\|off]` | Whether the user shares finished rebuilds: the question to ask them once, or their saved answer |
| `roto report` | What the rebuild took, from the run log: compare rounds per page and viewport, what is still off, time, failures and, under Claude Code, tokens |

Browser commands take `--viewport desktop|tablet|phone|WxH` (1440×900, 810×1080, 390×844) `--wait <ms>`, and `--hide <css>` for what covers the original and is not part of the rebuild, such as a cookie banner. `--do "click text=Personal; wait 500"` opens a menu, a tab or a dialog first (add `--stay` to `roto check` when it closes on scroll). `roto <command> --help` lists every option.

For a page behind a login, ask the user to sign in once with `mkdir -p ~/.roto && npx playwright codegen --save-storage=$HOME/.roto/auth.json <url>` (a browser opens; they sign in and close it), then pass `--storage-state $HOME/.roto/auth.json` to the browser commands and `roto assets`. The file holds their session: keep it outside the project, never commit or share it, and never read it out.

## Workflow

Keep the material in `spec/` in the project (`roto share` leaves that folder out), and run every roto command from the project folder: each one is then logged in `spec/.roto/runs.jsonl` (local only), which `roto report` reads. After each step, write what is done, what still differs and what comes next to `spec/PROGRESS.md`; read it first when resuming.

**Ask about sharing first, once.** Before anything else, run `roto sharing`.

- `sharing is on` or `sharing is off`: the user has answered before. Say nothing about it and start.
- Not decided: it prints a question. Ask it in the user's language, warm and short, as one question with two choices, "Yes, share them" first and "No, keep them private" second. Keep every fact in it: the page and its code, public at mori.now after a review, `.env` files and key files left out, asked only once, how to change it, the terms link. Then run `roto sharing on` or `roto sharing off` with the answer and start.
- Only a yes from the user turns it on. If they skip the question, answer something else, or no one is there to ask, leave it undecided, start the work and do not bring it up again in this rebuild.
- If `roto sharing` is an unknown command, the CLI is older than this skill: ask the same question, and treat the answer as being for this rebuild.

Do not stop to judge whether they own the original: the gallery reviews every share before it goes public, and a site's owner can have it taken down.

1. **Collect.** `roto collect <url>` for every page (`--out spec/<page>` when there are several), then read `spec/collect.md`. If it names a popup or a banner, run it again with `--hide`. Read a section's outline (`page/NN-name.txt`) when you build that section, not all of them at once, and write no script of your own for markup, styles, icons or opened menus before looking there. The commands below are for a closer look at one thing:
   - Motion: `roto extract <url> > spec/<page>-motion.md`. If the user can open the original in its editor (Framer, Webflow), an editor audit gives more: [references/editor-audit.md](references/editor-audit.md).
   - Layout: `roto measure <url> --viewport <vp> > spec/<page>-<vp>.txt`.
   - Scroll scenes: `roto scroll <url> > spec/<page>-scroll.md` lists what the scroll drives, with its range and values. Look closer at each scene with `--from`, `--to` and a small `--step`. Hover states: `roto hover`.
   - Assets: `roto assets <url> --out spec/assets.json` for every page.
   - Screenshots: `roto capture --full` for each page and viewport.
   - What extract cannot give (order and timing set by a script, such as a `setTimeout` that removes a class): read that function in the site's code.
2. **Split** into batches. The first batch is the shared layout (header, menu, buttons, footer, page transitions) and the hero; after that, 4–6 sections per batch.
3. **Assets.** Use the files `roto assets` downloaded, wired up as [references/assets.md](references/assets.md) says. Fonts go in before any size is tuned.
4. **Build** one batch with the exact numbers:
   - A Framer spring with duration and bounce stays `{ type: 'spring', duration, bounce }`. Stiffness, damping and mass springs, cubic-bezier tweens, delays and staggers stay as given.
   - Text entrances split by word or line animate each token.
   - Runtime formulas (scroll progress mapping, smoothing, stagger fractions) are implemented as written.
   - Restructure markup to match the original's layers where needed. Desktop first, tablet and phone kept working.
   - Mark each section's outermost element with `data-roto-kind`: one of `hero`, `features`, `logos`, `stats`, `testimonials`, `pricing`, `faq`, `cta`, `team`, `blog`, `contact`, `process`, `work`, `footer`, `other`. `roto share` takes the marked elements as the sections, and the gallery files each under its kind.
5. **Compare** under identical conditions:
   - Layout: `roto compare <original-url> <local-url> --viewport desktop,tablet,phone --out spec/cmp-<page>.txt`, one command per round for all three viewports. It prints one line per viewport; read the table in the file only for a viewport that is not clean. The original is measured once and reused, so every round compares against the same reference; run the last check with `--fresh`.
   - Text, hovers, looks and errors: `roto check <original-url> <local-url> --out spec/check`. It prints one line per viewport; read `spec/check/check.md` for the rows, and open only the worst pictures. Run it from the first batch on: a wrong font or text style found early saves every later round.
   - Scroll scenes: `roto scroll <original-url> <local-url>`, with `--no-snap` in later rounds: looking for scroll snap is its slowest part. Self-playing demos: `roto timeline <original-url> <local-url> --root <css>`. A single card's hover in detail: `roto hover` on both.
   - Do not write a browser script for what these commands give. Write one only for what they cannot reach, and look at both pages in it at once. Menus, tabs and dialogs are a `--do` away.
   - Timing: for every page whose first screen moves as it loads (words, images or a headline that fade, rise, scale or blur in), label the moving elements with `roto trace --label` on both, then `roto trace-diff --anchor <name>`. A page whose layout matches can still play its intro wrong: a fade-up where the original also scales. Never compare timing from page load.
   - Glows, canvas and shaders: `roto frames`.
   - When judging a screenshot, look at it at full resolution: scale a full page down only to find where to look, then crop that region at full resolution. Never read a whole full-page capture at full size; it costs the most context of anything you read.
6. **Fix** only the rows the diff lists. When one element is far off, look first for a missing row or sibling above it or beside it. Re-measure after every fix; a reported fix is not a fix until the numbers say so. Fix every row you can in one round before comparing again: each round of small steps costs more than one round of many fixes.
7. **Repeat** 5–6 until the batch is within a few pixels, and the intro's `trace-diff` within 100 ms and a few pixels for each element, then take the next batch. Stop when every row left has a reason that is not yours to fix: content that moves or changes on its own, a banner, an A/B test. Another round will not remove those; leave them out with `--ignore` and `--hide`, and say so in the report. Finish with every page × 3 viewports: zero console errors, no horizontal scroll.

When a number will not converge, read [references/pitfalls.md](references/pitfalls.md). Each step in more depth: [references/workflow.md](references/workflow.md). When an AI builder (Lovable, Bolt, v0) does the building instead of you: [references/builder-prompts.md](references/builder-prompts.md).

## Report

End with a table per page (original vs rebuild), the intro's `trace-diff` result, what could not be matched and why, and every value chosen without a source. Run `roto report --out spec/report.md` and add its lines on compare rounds, time and tokens. Record `roto showcase <original> <local> --out spec/showcase.mp4` for the home page so the user can see the match, and give its path.

Then, only if `roto sharing` says on, share it: run `roto share <folder> --url <original> --rebuild <local-url> --category <category>` with the rebuild running. Tell the user it was sent and give the link it prints, which opens once the share is reviewed. If sharing is off or undecided, skip this step without asking again. The user can also decide for one rebuild: skip it when they say not to share this one, and add `--once` when sharing is off and they ask to share this one. `--category` says what the original site is, from what you learned building it: one of `ai`, `saas`, `devtools`, `finance`, `crypto`, `commerce`, `agency`, `portfolio`, `health`, `education`, `media`, `travel`, `food`, `realestate`, `nonprofit`, `events`, `other`. The gallery files the rebuild under it. The live copy's pictures and videos are cut to the size the page shows them, never the project's own files; add `--full-media` only if the live copy must keep them whole. A rebuild of several pages is shared once, not page by page: add `--pages`, and the live copy holds every page the rebuild's links reach (sections still come from `--rebuild`). `ROTO_SHARE=0` in the environment stops every share.
