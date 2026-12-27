# Pitfalls met in real rebuilds

### 1. A preview link shows an old build
Some AI builders (Lovable and others) give preview URLs carrying a token pinned to one build. Keep using it and you measure a page without your fixes.
**Fix:** get a fresh "open in new tab" link from the builder before each measurement.

### 2. Motion matches, layout does not
An editor audit has the motion values but rarely the layout structure, so the builder makes the layout up:
- a 2×2 grid becomes 4 columns;
- section titles grow one step;
- the container gets a little wider.

**Fix:** send the measured geometry together with the audit.

### 3. "Done", but it is not
Common with 3D or cylindrical layouts and effects that follow the cursor.
**Fix:** dump the runtime transforms (each card's rotateY, translateX/Z, perspective) and ask again with those numbers.

### 4. Background tabs stop animations
Browsers stop requestAnimationFrame in hidden tabs, so rotation and entrances look frozen. `roto` runs headless and is not affected; your own browser tool may be.
**Fix:** before measuring in your own browser, count rAF calls per second:
```js
await page.evaluate(() => new Promise(r => { let n = 0, t = performance.now();
  const f = () => { n++; performance.now() - t < 1000 ? requestAnimationFrame(f) : r(n); };
  requestAnimationFrame(f); }));
```

### 5. Different text length moves the motion
With a new brand's copy, an effect that flies to a word in a sentence lands elsewhere once the line breaks change.
**Fix:** keep the same number of lines as the original, or give the landing point fixed coordinates.

### 6. The audit has no hover colour
It says "a background appears" without the value.
**Fix:** read the real colour with `roto hover`. Cards may differ from one another.

### 7. External modules are missing from the audit
Smooth scrolling and other loaded modules do not show their internals in the editor.
**Fix:** record the settings (such as intensity) and implement them, or use an open-source library such as Lenis.

### 8. The AI builder refuses to copy
Some builders refuse to carry over copy and branding as they are.
**Fix:** check first that the source is one you may use. If it is, say why in the request (your own site, a template's licence, permission), or go ahead with your own copy.

### 9. Credits run out
Building and fixing every batch in an AI builder burns credits fast.
**Fix:** sync the code to Git and continue with a local coding agent.

### 10. Timing looks off but is the same
The original may start its intro after a large background image loads while the rebuild starts at once. Compared from page open, a correct rebuild looks about 0.3 s early or late.
**Fix:** `roto trace` both pages and `roto trace-diff` them. The first frame an element moves is the most accurate anchor; the moment a class is removed (`--class-gone`) can be up to one frame early.

### 11. A downscaled screenshot shows differences that are not there
Thin strokes, small icons and 1px borders vanish when a screenshot is shrunk. An arrow inside a button looked missing and was there at full size.
**Fix:** crop that area at full resolution before fixing anything.

### 12. One missing piece shifts everything
Leave out a row pinned to the bottom of the screen (a calendar strip, for one) and the widget row above it drops off screen, though the widgets themselves are right.
**Fix:** when one element is far off, look for a missing sibling in the same parent. Measuring that parent's height on both sides shows it at once.

### 13. Entrance effects hide again off screen
Entrances with replay return to their start state (transparent, pushed down) when they leave the viewport. Measured from the top after scrolling through, they report their start positions, because `getBoundingClientRect` includes transforms.
**Fix:** `roto measure` brings each section into view and lets it settle first. Raise `--settle` for slow entrances.

### 14. The site's CSP blocks the measuring code
Code that uses `eval` or `new Function` fails on pages with a strict content security policy.
**Fix:** pass CSS selector strings, not functions. Every `roto` command does.

### 15. A glass panel is darker or muddier than the original
Some sites do not use `backdrop-filter`: they paint a pre-blurred copy of the background photo inside the panel and keep it aligned with the photo behind. Replace that with `backdrop-filter` or a flat colour and the panel goes muddy.
**Fix:** a blurred image held in a CSS variable in `roto assets` means this technique. Use that blurred file and align it the same way, computing each panel's `background-position` and `background-size` from the background's position and crop on screen.

### 16. A cycling screen measured once
When a hero swaps demo screens every few seconds, one measurement only holds the screen showing at that moment. Mixed with measurements taken at other times, it produces false differences.
**Fix:** find which screen shows when (`roto timeline`, or the code) and measure each screen at its own time.

### 17. The phone page jumps while you read
A demo higher up that grows and shrinks makes the browser move the scroll to keep its place, and the page seems to snap. `roto scroll` reports it as settling by itself.
**Fix:** check whether the original does it too. If not, give the demo a fixed height, or set `overflow-anchor: none` on it.

### 18. The intro looks right, but is not the same
Layout within a pixel and screenshots that match are not proof of the intro. A headline that only fades up where the original also grows from 90% looks the same in a still, and a generic stagger passes a quick look.
**Fix:** trace the first screen's moving elements on both pages and read `roto trace-diff`: start, length and the place, size and opacity each sets off from.
