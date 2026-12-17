# Motion values from the editor's AI (read-only audit)

For when the member can open the original in its editor: their own project, or a template they remixed under its licence. Written for Framer; Webflow, Figma (with a plugin) and other editors with a built-in AI work the same way. Without editor access, use `roto extract <url>`.

**Tips**
- Always start with "Do not change anything". Without it, the AI may edit the project.
- Ask for a downloadable markdown file: chat answers get cut off.
- Ask 3–7 pages at a time.

## 1. One page (desktop)

```
Do not change anything. Read-only audit of the <PAGE> page. List EVERY layer or component
instance that has an interaction or animation setting: Appear/entrance effects, Scroll effects /
scroll transforms / scroll speed / sticky, Hover / Press / Focus variants or effects, Loop effects,
Drag, Ticker/marquee, variant transitions, smart component interactions, and code components /
code overrides. For each, give: section (in page order), layer path, effect type, trigger, exact
FROM and TO values (opacity, x, y, scale, rotate, blur, skew, size, color...), transition type and
exact values (spring stiffness/damping/mass or duration/bounce, or bezier + duration), delay,
stagger, replay, thresholds and scroll ranges. For code overrides/components, describe the runtime
behavior with exact formulas. Output compact tables per section. Provide it as a downloadable
markdown file.
```

## 2. Several pages (shared components by name only)

```
Do not change anything. Read-only audit, same format as before, for these pages: <LIST>.
DESKTOP breakpoint only. Reference reusable components already documented (<LIST>) by name only;
fully document any NEW components. Provide it as a downloadable markdown file.
```

## 3. Tablet and phone: differences only

```
Do not change anything. Read-only audit of the TABLET and PHONE breakpoints for: <LIST>, plus the
shared layout (navigation incl. mobile menu, footer). For each section list ONLY what differs from
desktop: entrance values, scroll effects, sticky, hover/tap variants, component variant used,
hidden/visible layers, stack direction, gaps, paddings, column counts, font sizes, fixed sizes.
Say "same as desktop" when identical. Provide it as one downloadable markdown file.
```

## 4. Code files verbatim (the member's own project only)

```
Do not change anything. Export the complete, verbatim source of every code file in this project
(code overrides and code components), each preceded by its file name, plus where each is used.
Provide it as one downloadable markdown file.
```

> Use 4 only for code the member wrote or may clearly reuse. Most marketplace templates forbid redistributing their code.
