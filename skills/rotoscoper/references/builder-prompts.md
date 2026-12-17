# Prompts for an AI builder

For when an AI builder (Lovable, Bolt, v0) builds the batches and you measure and steer it.

## Build one batch

Attach `<batch>-motion.md` (from `roto extract` or an editor audit), `<batch>-geometry.txt` (from `roto measure`), `assets.json` (from `roto assets`, with the files in `public/assets/`) and 1–3 screenshots of the batch.

```
Attached <batch>-motion.md is the exact animation/interaction audit for <SECTIONS>, and
<batch>-geometry.txt is the layout measured on the live original at 1440px
(TAG x,y relative to section top, WxH, rN radius, fs font size, section heights).
Match BOTH: same layout AND same motion.
assets.json lists every image, font and video with its local "href": put each
image where its "url" was used, with the same object-fit/position ("fit",
"position"), set uses with a "variable" through that CSS custom property, and
declare one @font-face per font file with its family, weight and style.

Rules:
- Use the exact numbers. Framer "spring with duration + bounce" → {type:'spring', duration, bounce};
  stiffness/damping/mass springs as given; tweens as cubic-bezier arrays; delays/staggers as given.
- Text entrance with tokenization word/line → split into tokens and animate each with the given style.
- Runtime formulas (scroll progress mapping, easing, stagger fractions, smoothing) must be
  implemented as written (useScroll + useTransform/useSpring or a rAF loop).
- Restructure markup where needed to match the layer structure.
- Desktop first; keep tablet/phone working.
After implementing, measure your version and print "original vs yours" for each section height
and main block, and list what you could not reproduce.
```

**Tips**
- When the motion comes from `roto extract`, add one line on the order and timing set by script (the `setTimeout` that removes a class, for one): the extract has values but often no order.
- One line of structure per section ("2×2 grid", "the second card is open by default") cuts errors sharply.
- With a new brand's copy, warn that line breaks may change with text length.

## Fix from a diff

Paste the tables from `roto compare`, `roto scroll`, `roto hover` and `roto trace-diff` as they are.

```
I compared the live original and your preview at 1440×900 with the same scroll positions.
Motion matches; only these values differ. Fix to the ORIGINAL values and re-measure:

| Section | Item | Original | Yours |
|---|---|---|---|
| Hero | card 1 (scrollY 0) | x40 y680 320px | x40 y500 320px |
| Features | layout | 2×2 grid, cards 540×360 | 4 columns 270×460 |
| Pricing | title | 40px / lh 44 / ls -0.8 | 56px |

Hover values measured on the original:
- <component>: <property> <from> → <to>, transition <...>

Timing measured from the moment each page's motion starts (not from page load):
| ms after start | element | Original | Yours |
|---|---|---|---|
| 300 | app panel | y674 | y720 |

Keep all timing/easing as is unless the timing table says otherwise.
Print the same tables with your new values after fixing.
```

(The numbers above are examples.)

**One-liners that work**
- "List only the values you chose yourself because the audit had none."
- "Measure the <name> section at the original's scrollY points (0/450/900/...) and compare positions and sizes."
- "Compare the computed styles of <name> before and after hover with the original, and fix only what differs."
