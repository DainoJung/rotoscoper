# Images

**Every image of the original is replaced by a generated one**: photos, thumbnails, backgrounds, and the blurred copies behind glass panels. The original's images are never fed to the generator as a reference (`--ref` or similar) either: what comes out would be a derivative of them.

## Steps

1. **List:** `smr images <url> --section '#hero' --out spec/img/inventory.json`. Hidden images (another tab or screen) come out with `visible: false`.
2. **Plan:** `smr img plan spec/img/inventory.json --out spec/img/manifest.json --dir public/img`
   - Each image gets an entry with its size, crop position and role.
   - Blurred copies (`*-blur`) and mobile copies (`*-m`) become `derive` entries: made from the generated base with ffmpeg, never generated on their own. Tune the blur (`derive.blur`) by comparing with the original side by side.
3. **Prompts:** fill each `prompt` in the manifest as below.
4. **Generate:** `smr img gen spec/img/manifest.json`
   - The default generator is [image-use](https://github.com/leeguooooo/image-use). Use any other with `IMG_GEN_CMD` or `--cmd`; `{prompt} {raw} {gensize} {width} {height} {id}` each fill one argument:
     ```bash
     IMG_GEN_CMD="python3.12 /path/to/image-use {prompt} -o {raw} --size {gensize} --quiet --backend codex" \
       npx -y site-motion-replicator img gen spec/img/manifest.json --only hero-bg
     ```
   - Each image is cropped to its target size around the original's position, then the `derive` entries are made.
   - Generators output about 1536px. Larger backgrounds are scaled up and turn slightly soft, which is fine for a background or a blurred copy.
5. **Wire up:** put each `out` path where its `original` was used, with the same `fit` and `position`. Entries with a `variable` go through that CSS custom property.
6. **Check:** screenshots side by side at the same viewport. The pictures differ by design, so judge position, size, crop, brightness, and whether the area behind the UI stays quiet.

## Writing a prompt

Describe the **role** the image plays on the page, not the original picture.

- **Role and ratio:** "full-bleed hero background, landscape 16:9, cropped around 50% / 40%"
- **Where the UI sits**, from the geometry: "the upper 55% sits behind a centred headline and a glass app window: keep it smooth and low-detail there"
- **Light and colour range**, only what the screenshot shows: "deep blue at the top fading to pale blue, a warm band at about 55% height, darker at the bottom"
- **Never:** the original site's or artist's name, "same as …", logos, real people, brands, text in the image
- **A set of thumbnails:** one different scene per image, not one prompt run six times
- **Logos and icons:** draw them as SVG; don't generate them

Template:

```
<role>, <orientation>. <your own subject and setting>. <light and colour range>. <where UI sits and what stays quiet>. <photographic | illustrated>, no text, no logos.
```

Example:

```
Full-bleed hero background photo, wide landscape. A misty mountain valley at dawn, layers of ridges fading into haze. Clear pale sky in the upper half, soft warm light along the ridgeline at about 60% of the height, cool green-grey slopes in the lower third. The upper half sits behind a centred headline and a large product screenshot: keep it smooth, no birds, no bright spots. Photographic, no text, no logos.
```
