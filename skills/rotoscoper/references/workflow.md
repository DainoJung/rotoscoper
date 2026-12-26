# The workflow in depth

## 1. Collect

### Motion values

`roto extract <url>` first works out what the site was built with, then reads the values from where that builder keeps them.

| Built with | What comes out | How far it goes |
|---|---|---|
| Framer | Appear effects from the HTML (per breakpoint); hover variants, transitions and scroll effects from the bundles | High |
| CSS | `@keyframes`, transitions, animations, `:hover`, `@property`, scroll-driven timelines | High |
| GSAP | `gsap.to/from/fromTo/set/timeline` calls and ScrollTrigger configs | High |
| Webflow | Interaction counts by event, action and easing | Medium: read the IX2 JSON for details |
| Other JS | Springs, `element.animate()`, cubic-beziers, where rAF, lerp and IntersectionObserver are used | Points at the code to read by hand |
| Canvas, WebGL | Almost nothing as values | Watch it with `roto trace` and `roto frames` |

- Extracted values have no order. When a script runs the sequence (adding and removing classes), read that function: it is usually a few `setTimeout` calls.
- A component that cycles through screens (a hero with a rotating demo) is measured once per screen. Find which screen shows when, from the code or `roto trace`, before measuring.
- With editor access, an editor audit lists every effect with its trigger and values. Ask complex pages alone and the rest 3–7 pages at a time; for tablet and phone, ask only for what differs from desktop ([editor-audit.md](editor-audit.md)).

### Layout

- `roto measure` scrolls through the page once so lazy content mounts, then brings each section into view and lets it settle before measuring it. Raise `--settle` when entrances are slow.
- Sections are found as full-width blocks with full-width siblings. When the page wraps everything in one block, pass `--sections 'main > section'` or whatever selector names them.
- Measure desktop, tablet and phone: `--viewport desktop|tablet|phone`. Tablet and phone also turn on touch, as a real device does.
- `roto scroll <url>` goes down the page and back up. What has the same value at the same scrollY both times is driven by the scroll; entrances and loops are left out. With `--selector` and `--points` it follows chosen elements, which keep the same `#index` at every point; a faded one shows its opacity (`o0.40`), a video its time (`t1.20s`).
- For main cards and buttons, `roto hover` records each value that changes on hover.

### Assets

`roto assets <url>` downloads every image, font and video the page uses, including hidden images (another tab or screen), CSS backgrounds, and images held in CSS custom properties, such as the pre-blurred copies some sites use to fake frosted glass. See [assets.md](assets.md).

### Screenshots

`roto capture --full` for each page and viewport. Combine section shots into 1–3 images per page when handing them to an AI builder: most limit attachments.

## 2. Split

- First batch: shared layout (header, menu, buttons, footer, page transitions) and the hero.
- Then 4–6 sections per batch.
- Each batch gets its part of the motion values, its part of the geometry, its assets and its screenshots, together.

## 3. Assets

See [assets.md](assets.md). Fonts first: every line break depends on them.

## 4. Build

When the rebuild carries a different brand, keep a name map (original name → new name) with every batch, and expect different line breaks where text length changes.

## 5. Compare

Identical conditions matter more than anything else:

- the same viewport;
- the same scrollY;
- the mouse moved away before hovering, and the same wait (1–1.5 s until springs stop);
- the same motion start: `roto trace` records from the moment the page commits, and `roto trace-diff` aligns both recordings on their anchor before comparing;
- the latest build: AI builder preview links can stay pinned to an old build ([pitfalls.md](pitfalls.md)).

What `roto compare` matches: sections are aligned like a text diff, so one missing section does not shift every one after it, and blocks are paired by position and size whatever their tag (a `DIV` in the original may be an `IMG` in the rebuild).

What `roto check` matches: texts are paired by their words, whatever the markup, and the rebuild is pictured where it shows the same texts, so a page that is longer above does not make everything below look wrong. Same style on ten texts is one row. What moves on its own (a playing video, a loop) is blue and not counted: judge it by eye once.

## 6. Fix

Put the diff rows in the fix as they are: "original y680, yours y500" fixes what "make it closer" never does. When one element is far off, look for missing structure above it or on its row before touching it: one missing row pushes everything after it.

## 7. Finish

Every page × 3 viewports: no console errors, no horizontal scroll.
