# Assets

`roto assets <url> --out spec/assets.json` downloads what the page draws with into `public/assets/` and writes a manifest. Run it once per page; add `--viewport phone` when the phone layout loads other images.

## What the manifest holds

- **images**: each file at the largest size the page offers (the biggest `srcset` candidate), with `href` (its web path), `natural` (its pixel size) and `uses`: every place the page shows it, with `kind` (`img`, `picture-source`, `css-background`, `css-variable`, `video-poster`, `svg-image`), `rendered` size, `at` (position in the section), `fit`, `position`, `radius`, `alt` and `visible` (false for an inactive tab or screen).
- **fonts**: each file with its `@font-face` `family`, `weight`, `style` and `unicodeRange`. A family split into several unicode ranges comes as several files.
- **videos**: each file with its poster, size, fit and `autoplay`/`loop`/`muted`.
- **failed**: what could not be downloaded, and why.

Files are named by the type the server sends: a CDN can send AVIF for a URL ending in `.png`. Each name ends in a short hash of its source URL (`hero-1a2b3c4d.jpg`), so pages that share one `public/assets/` folder never overwrite each other's files and a re-run keeps every name; take the name from `href`, never guess it.

## Wiring them up

- **Images:** put `href` where the original used `url`, with the same `object-fit` and `object-position` (`fit`, `position`) for an `img`, and the same `background-size` and `background-position` for a `css-background`.
- **CSS variables:** a `css-variable` use names the custom property (`variable`) and the rule (`selector`) that set it. Set the same property; some sites paint a pre-blurred photo through one to fake frosted glass ([pitfalls.md](pitfalls.md) 15).
- **Fonts:** declare one `@font-face` per file with its family, weight, style and unicode range, before tuning any size or width. A different font has different metrics, and every line break after it moves.
- **Videos:** keep `autoplay`, `loop`, `muted` and `playsInline` as listed; autoplay needs `muted` and `playsInline` on phones.
- **SVG icons and logos** inside the markup are not files: copy them from the page's markup.
