---
name: site-motion-replicator
description: Rebuild a website so its layout, animation, hover and scroll motion match the original by measurement, not by eye. Use when asked to clone, replicate, recreate or "make it like" a site from its URL, or to make a rebuild's spacing, motion or timing match an original.
---

# Site Motion Replicator

A rebuild made by eye gets close and still feels wrong: spring strength, delays and staggers, hover angles and colours, scroll stages, card sizes and column counts drift. Close that gap with numbers. Read the motion values from the site's code, measure the layout in a real browser, build one batch at a time, and diff the rebuild against the original until they match within a few pixels.

## The CLI

Every measurement runs through one CLI with its own headless Chromium. It needs Node 18.3+, and Chromium downloads on first use. Below, `smr` means:

```bash
npx -y site-motion-replicator <command>
```

| Command | Gives |
|---|---|
| `smr extract <url>` | Motion values from the published HTML, CSS and JS: Framer appear effects and hover variants, CSS keyframes and transitions, GSAP tweens and ScrollTriggers, Webflow interactions, JS springs |
| `smr measure <url>` | Each section and the blocks in it: x, y, size, radius, font size, line height, letter spacing |
| `smr compare <original> <rebuild>` | A table of every layout difference; each side is a URL or a saved `measure` dump |
| `smr scroll <url>... --selector <css> --points 0,450,900` | Element positions at each scrollY, for sticky stages, parallax and flying cards |
| `smr hover <url>... --at x,y --scroll <y>` | Computed styles that change when the card under that point is hovered |
| `smr trace <url> --label name=<css> --out a.json` | Every frame of the chosen elements from the moment the page commits |
| `smr trace-diff a.json b.json --anchor <name>` | Timing differences, with both recordings aligned on their own motion start |
| `smr frames <original> <rebuild> --clip x,y,w,h --out <dir>` | Two rows of frames for effects geometry cannot measure: glows, canvas, WebGL |
| `smr capture <url> --out shot.png [--full \| --section <css>]` | Reference screenshots |
| `smr images <url> --section <css>` | Every image a section uses, with its size, crop and role |
| `smr img plan\|gen\|derive` | Replacement images planned, generated and fitted to the exact size (needs ffmpeg) |

Browser commands take `--viewport desktop|tablet|phone|WxH` (1440×900, 810×1080, 390×844) and `--wait <ms>`. `smr <command> --help` lists every option.

## Workflow

Keep the material in `spec/` in the project. After each step, write what is done, what still differs and what comes next to `spec/PROGRESS.md`; read it first when resuming.

1. **Collect.** Do it for every page, and for desktop, tablet and phone.
   - Motion: `smr extract <url> > spec/<page>-motion.md`. If the member can open the original in its editor (Framer, Webflow), an editor audit gives more: [references/editor-audit.md](references/editor-audit.md).
   - Layout: `smr measure <url> --viewport <vp> > spec/<page>-<vp>.txt`.
   - Scroll scenes, hover states and images: `smr scroll`, `smr hover`, `smr images --out spec/img/inventory.json`.
   - Screenshots: `smr capture --full` for each page and viewport.
   - What extract cannot give (order and timing set by a script, such as a `setTimeout` that removes a class): read that function in the site's code.
2. **Split** into batches. The first batch is the shared layout (header, menu, buttons, footer, page transitions) and the hero; after that, 4–6 sections per batch.
3. **Images.** Never use the original's images or feed them to a generator. `smr img plan` → write each prompt as [references/images.md](references/images.md) says → `smr img gen`. Without an image generator, use plain placeholders of the planned size and say so. Draw logos and icons as SVG.
4. **Build** one batch with the exact numbers:
   - A Framer spring with duration and bounce stays `{ type: 'spring', duration, bounce }`. Stiffness, damping and mass springs, cubic-bezier tweens, delays and staggers stay as given.
   - Text entrances split by word or line animate each token.
   - Runtime formulas (scroll progress mapping, smoothing, stagger fractions) are implemented as written.
   - Restructure markup to match the original's layers where needed. Desktop first, tablet and phone kept working.
5. **Compare** under identical conditions:
   - Layout: `smr compare <original-url> <local-url> --viewport <vp>`.
   - Scroll and hover: the same `smr scroll` or `smr hover` call on both URLs, read side by side.
   - Timing: `smr trace` on both, then `smr trace-diff`. Never compare timing from page load.
   - Glows, canvas and shaders: `smr frames`.
   - When judging a screenshot, look at it at full resolution.
6. **Fix** only the rows the diff lists. When one element is far off, look first for a missing row or sibling above it or beside it. Re-measure after every fix; a reported fix is not a fix until the numbers say so.
7. **Repeat** 5–6 until the batch is within a few pixels, then take the next batch. Finish with every page × 3 viewports: zero console errors, no horizontal scroll.

When a number will not converge, read [references/pitfalls.md](references/pitfalls.md). Each step in more depth: [references/workflow.md](references/workflow.md). When an AI builder (Lovable, Bolt, v0) does the building instead of you: [references/builder-prompts.md](references/builder-prompts.md).

## Report

End with a table per page (original vs rebuild), what could not be matched and why, and every value chosen without a source.
