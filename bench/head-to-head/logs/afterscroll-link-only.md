# afterscroll, link-only

Every message and tool call of the run, tool results left out (they hold the original pages' content). Long inputs are cut at 600 characters.

- `Bash` ls -la && git log --oneline | head; which node npx python3

- `ToolSearch` {"query": "select:mcp__playwright__browser_navigate,mcp__playwright__browser_evaluate,mcp__playwright__browser_take_screenshot,mcp__playwright__browser_resize,mcp__playwright__browser_run_code_unsafe"}

- `mcp__playwright__browser_resize` {"width": 1440, "height": 900}

- `mcp__playwright__browser_navigate` {"url": "https://afterscroll.framer.website"}

- `Bash` cat .playwright-mcp/*.yml | head -300

- `Bash` mkdir -p $SCRATCH/src && cd $_ && curl -sL https://afterscroll.framer.website -o index.html && wc -c index.html && grep -o 'https://framerusercontent.com/[^"'"'"' )]*' index.html | sort -u | head -80

- `mcp__playwright__browser_evaluate` {"function": "() => { const out=[]; document.querySelectorAll('#main > div > *, [data-framer-name]').forEach(e=>{const r=e.getBoundingClientRect(); if(r.height>200) out.push([e.tagName, e.getAttribute('data-framer-name'), Math.round(r.top+scrollY), Math.round(r.height), getComputedStyle(e).position, getComputedStyle(e).backgroundColor])}); return {h:document.documentElement.scrollHeight, out: out.slice(0,60)} }"}

## Claude
Studying the original site: it's ~16k px tall with three scroll-driven sections (hero, work list, stacked deck). Capturing screenshots across scroll positions next.

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const dir='$SCRATCH/shots'; const fs=require('fs'); fs.mkdirSync(dir,{recursive:true}); const ys=[0,450,900,1350,1800,2400,3000,3600,3900,4500,5400,6300,7200,8100,9000,9900,10800,11400,12000,12600,13200,13800,14600,15200,16000]; for (const y of ys){ await page.evaluate(y=>window.scrollTo(0,y), y); await page.waitForTimeout(900); await page.screenshot({path:`${dir}/d_${String(y).padStart(5,'0')}.jpg`, type:'jpeg', quality:50}); } return 'ok'; }"}

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const dir='$SCRATCH/shots'; const ys=[0,450,900,1350,1800,2400,3000,3600,3900,4500,5400,6300,7200,8100,9000,9900,10800,11400,12000,12600,13200,13800,14600,15200,16000]; for (const y of ys){ await page.evaluate(y=>window.scrollTo(0,y), y); await page.waitForTimeout(900); await page.screenshot({path:`${dir}/d_${String(y).padStart(5,'0')}.jpg`, type:'jpeg', quality:50}); } return 'ok'; }"}

- `Bash` cd $SCRATCH/shots && ls && python3 -c "import PIL; print('pil')"

- `Read` {"file_path": "$SCRATCH/shots/d_00000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_00900.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_01800.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_03000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_00450.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_01350.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_02400.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_03600.jpg"}

- `Bash` cd $SCRATCH/src && grep -oE '(src|href)="[^"]*\.m?js[^"]*"' index.html | sort -u | head -40

## Claude
Downloading the site's JS bundles to read how the scroll animations are built.

- `Bash` cd $SCRATCH/src && B=https://framerusercontent.com/sites/2dhXrcw0RmkMwKPcWi4K5F; for f in shared-lib.BF2QIpud.mjs uGLQjSlqLizd6Pp7WtydmvdUDU42lRYeCami8_l03oo.BKke9tIj.mjs script_main.Cz390Rm3.mjs toplevel-deps.BKXjmf-u.mjs; do curl -s $B/$f -o $f; done; wc -c *.mjs; grep -oE 'import[^;]*from"[^"]+"' *.mjs | grep -oE '"[^"]+"' | sort -u | head -40

- `Bash` cd $SCRATCH/src && grep -oE '[A-Za-z]{4,}' uGLQ*.mjs | sort | uniq -c | sort -rn | awk '$1<6' | grep -iE 'ring|cyl|scatter|grid|stack|deck|phase|helix|tilt|marquee|card' | head -40; grep -c '' toplevel-deps.BKXjmf-u.mjs

- `Bash` cd $SCRATCH/src && for f in uGLQ*.mjs toplevel-deps*.mjs shared-lib*.mjs; do npx -y prettier@3 --parser babel "$f" > "pretty_${f%%.*}.js" 2>/dev/null; done; wc -l pretty_*; grep -n 'Ring\|Grid\|marqueeText\|Deck' pretty_uGLQ*.js | head -30

## Claude
Found the custom components in the page bundle. Reading them.

- `Read` {"file_path": "$SCRATCH/src/pretty_uGLQjSlqLizd6Pp7WtydmvdUDU42lRYeCami8_l03oo.js", "limit": 1300}

## Claude
The custom components' code is readable, so I can port the animation math exactly. Reading the rest.

- `Read` {"file_path": "$SCRATCH/src/pretty_uGLQjSlqLizd6Pp7WtydmvdUDU42lRYeCami8_l03oo.js", "offset": 1300, "limit": 950}

- `Bash` cd $SCRATCH/src && grep -n 'radius:\|spin:\|smoothing:\|glass:\|canvasEffect\|accentColor:\|panelColor\|boardColor:\|mutedColor:\|textColor:\|height: `\|data-framer-name' pretty_uGLQ*.js | sed -n '1,400p' | awk -F: '$1>2700'

- `Bash` cd $SCRATCH/src && sed -n 2960,3260p pretty_uGLQ*.js

- `Bash` cd $SCRATCH/src && F=$(ls pretty_uGLQ*.js); echo WORK; sed -n 3615,3800p $F | grep -oE 'images/[A-Za-z0-9]+\.jpg\?width=[0-9]+&height=[0-9]+`' ; echo DECK; sed -n 3818,3960p $F | grep -oE 'images/[A-Za-z0-9]+\.jpg\?width=[0-9]+&height=[0-9]+`'; sed -n 3818,3970p $F | grep -vE 'pixel|src|\$\(|^\s*\},?$|^\s*\{$' | grep -v '`[A-Z][a-z].*`,$' | head -60

- `Read` {"file_path": "$SCRATCH/shots/d_13800.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_12000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_14600.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_15200.jpg"}

- `Bash` cd $SCRATCH/src && F=$(ls pretty_uGLQ*.js); sed -n 4700,4770p $F | cut -c1-3000; grep -n 'Start a project\|Afterscroll' pretty_*.js | head

## Claude
Pulling computed styles from the live page for the static sections (nav, about, services, contact, footer).

- `mcp__playwright__browser_evaluate` {"function": "() => { const res=[]; const sel=['nav','[data-framer-name=About]','[data-framer-name=Services]','[data-framer-name=Contact]','footer']; for (const s of sel){ const root=document.querySelector(s); if(!root) continue; root.querySelectorAll('*').forEach(e=>{ const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim(); const cs=getComputedStyle(e); const r=e.getBoundingClientRect(); if(t){ res.push([s.slice(0,12), t.slice(0,30), cs.fontFamily.slice(0,30), cs.fontSize, cs.fontWeight, cs.letterSpacing, cs.lineHeight, cs.color, cs.textTransform, Math.round( …

- `mcp__playwright__browser_evaluate` {"function": "() => { const pick=(e)=>{const cs=getComputedStyle(e); const r=e.getBoundingClientRect(); return {n:e.getAttribute('data-framer-name')||e.tagName, x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height), pos:cs.position, bg:cs.backgroundColor, bgi:cs.backgroundImage.slice(0,120), br:cs.borderRadius, pad:cs.padding, bb:cs.borderBottom, bs:cs.boxShadow, bf:cs.backdropFilter, z:cs.zIndex}}; const out=[]; const nav=document.querySelector('nav'); let p=nav; for(let i=0;i<3;i++){out.push(pick(p)); p=p.parentElement;} nav.querySelectorAll('a').forEach(a=>out.pus …

- `mcp__playwright__browser_evaluate` {"function": "() => { const img=document.querySelector('[data-framer-name=Preview] img'); const nav=document.querySelector('nav'); const f=document.querySelector('footer'); const ac=(e)=>{const a=getComputedStyle(e,'::after'); return [a.content,a.borderWidth,a.borderColor,a.borderStyle].join(' ')}; return {src:img.src, nav:ac(nav), navvars:nav.getAttribute('style'), foot:ac(f), footstyle:f.getAttribute('style')} }"}

## Claude
Now checking tablet and phone layouts.

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const dir='$SCRATCH/shots'; const out={}; for (const [nm,w,h] of [['t',820,1180],['p',390,844]]) { await page.setViewportSize({width:w,height:h}); await page.goto('https://afterscroll.framer.website'); await page.waitForTimeout(2500); const H = await page.evaluate(()=>document.documentElement.scrollHeight); out[nm]=H; const n=Math.ceil(H/(h*0.6)); for (let i=0;i<=n;i++){ const y=Math.round(i*h*0.6); await page.evaluate(y=>window.scrollTo(0,y), y); await page. …

- `Bash` cd $SCRATCH/shots && ls p_* | tr '\n' ' '

- `Read` {"file_path": "$SCRATCH/shots/p_00000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/p_02026.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/p_04051.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/p_06077.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/t_00000.jpg"}

- `Bash` cd $SCRATCH/shots && ls t_* | tail -8 | tr '\n' ' '; ls p_* | tail -6 | tr '\n' ' '

- `Read` {"file_path": "$SCRATCH/shots/t_19824.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/p_13673.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/p_15192.jpg"}

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const out={}; for (const [nm,w,h] of [['t',820,1180],['p',390,844]]) { await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(800); out[nm]=await page.evaluate(()=>{ const res=[]; for (const s of ['nav','[data-framer-name=About]','[data-framer-name=Services]','[data-framer-name=Contact]','footer']){ const root=document.querySelector(s); root.querySelectorAll('*').forEach(e=>{ const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim(); const cs=getComputedStyle(e); if(t && e.getBoundingClientRect().width>0){ res.push( …

## Claude
Gathering the last details (button hover states, appear animations), then I'll write the site.

- `Bash` cd $SCRATCH/src && grep -n 'hover\|Hover' pretty_toplevel-deps.js | head -30; grep -n 'framer-[a-z0-9]*-container\|__framer__animate\b\|__framer__enter\|__framer__exit\|Kt\b\|zt =\|zt)' pretty_uGLQ*.js | head -40

- `Bash` cd $SCRATCH/src && sed -n 2900,2965p pretty_uGLQ*.js | tr -s ' \n' ' '; echo; sed -n 1110,1135p pretty_toplevel-deps.js; sed -n 1195,1300p pretty_toplevel-deps.js | grep -n 'backgroundColor\|scale\|opacity\|rotate' ; grep -o '\.framer-[A-Za-z0-9]* \.framer-[a-z0-9]* {[^}]*}' pretty_toplevel-deps.js | head -0; grep -n 'hover' pretty_toplevel-deps.js | sed -n 1p

- `Bash` cd $SCRATCH/src && grep -oE '@font-face\{[^}]*\}' index.html | grep -E 'U\+0000-00FF' | sed 's/unicode-range:[^;]*;//' 

- `Bash` cd $SCRATCH/src && grep -oE '@font-face ?\{[^}]*\}' index.html | head -3; grep -c '@font-face' index.html; grep -oE '@font-face ?\{[^}]*\}' index.html | grep -iE '0000-00FF' | head

- `Bash` cd $SCRATCH/src && sed -n 3615,3640p pretty_uGLQ*.js; sed -n 3790,3812p pretty_uGLQ*.js

## Claude
I have everything needed. Downloading images and fonts into the repo.

- `Bash` mkdir -p assets/img assets/fonts && cd assets/img && for id in pI4IEQvx8fnwtWbl5mEgREReTw Vb6gZhfuvE6PFNo89mmD64ruv6U 1sTfvOWffBP8OdPhg82VhCZ4 cHUTJDxvlEWquzuKvrC4uXYm5U 0ZznTh06uXEHhacDUVawgqtz8 wmBgMHaKUiCA5gVIfnswgCU5J3g rM0J9SDnYH4QqLKdCHuptuelut4 O1COdGZxX7vK8oNQRu3IJqjO0E lJiCzdMXOZX6u2MTbqxPUwGX0cI l6Of0yfHLsoZioKXCmat80hMZdM 7kgtwJegEH9PpSp7pEhpJhvnemI IPJ0GatwSURzAZ7wJ4QjLkEVI i6dLZG4nx7KSeQLE28aI4SIKXDo XtEnK8jvIAT98GNdJUFvz93Hhlw 3PDu5C2sDYieQEZZJDMf72XVSVA I0SaV7dLGjFOwCE8P5hVpIvnZo; do curl -s "https://framerusercontent.com/images/$id.jpg?width=800" -o $id.jpg & done; curl -s "htt …

## Claude
Writing the site now: static HTML/CSS plus one JS file that ports the three scroll-driven components (hero, work showcase, stack deck).

- `Write` ~/rotoscoper-bench/afterscroll/link/index.html (5086 chars)

- `Write` ~/rotoscoper-bench/afterscroll/link/styles.css (8705 chars)

## Claude
Now the JS port of the three scroll components.

- `Write` ~/rotoscoper-bench/afterscroll/link/main.js (36656 chars)

- `Bash` cd ~/rotoscoper-bench/afterscroll/link && sed -i '' 's/var box = { w: kw, h: kh, vw: D, vh: O };/var box = { w: kw, h: kh, vw: kw, vh: kh };/' main.js && grep -n 'var box' main.js && node --check main.js && (lsof -ti tcp:2101 || true)

- `Bash` python3 -m http.server 2101 --bind 127.0.0.1

## Claude
Server's up on 2101. Capturing my build at the same scroll positions to compare against the original.

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const dir='$SCRATCH/shots'; await page.setViewportSize({width:1440,height:900}); const errs=[]; page.on('pageerror', e=>errs.push(e.message)); await page.goto('http://127.0.0.1:2101/'); await page.waitForTimeout(2500); const H=await page.evaluate(()=>document.documentElement.scrollHeight); const ys=[0,900,1800,2400,3600,5400,7200,9000,9900,12000,13800,14600,15200,16000]; for (const y of ys){ await page.evaluate(y=>window.scrollTo(0,y), y); await page.waitForT …

## Claude
Page height matches (16026 vs 16025). Viewing screenshots.

- `Read` {"file_path": "$SCRATCH/shots/m_00000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_00900.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_02400.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_03600.jpg"}

## Claude
Hero and About look nearly identical to the original. Comparing the work and deck frames.

- `Read` {"file_path": "$SCRATCH/shots/m_05400.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_05400.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_09000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/d_09000.jpg"}

## Claude
Close, but the work list's font differs slightly (original fits "Brand identity" on one line). Checking the original's computed list style.

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { await page.goto('https://afterscroll.framer.website'); await page.waitForTimeout(2000); await page.evaluate(()=>window.scrollTo(0,5400)); await page.waitForTimeout(1500); return await page.evaluate(()=>{ const li=document.querySelector('[data-framer-name=Work] li'); const cs=getComputedStyle(li); const sp=li.children[1]; const r=sp.getBoundingClientRect(); const h1=document.querySelector('h1'); return {ff:cs.fontFamily, fs:cs.fontSize, fw:cs.fontWeight, ls:cs.letterSpacing, w:r.width, h1ff:getComputedStyle(h1).fontFamily, fonts:[...document.fonts].filter(f=>f.status …

## Claude
The original measures list size from the content box (excluding the 5vw padding), and its `→` comes from a fallback font because Framer's Inter subset leaves out U+2192. Fixing both.

- `Bash`
```
python3 - <<'EOF'
import re
p='styles.css'; s=open(p).read()
ur='unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2070, U+2074-207E, U+2080-208E, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;'
s=s.replace('font-display: swap; }', 'font-display: swap; '+ur+' }')
open(p,'w').write(s)
p='main.js'; s=open(p).read()
s=s.replace('''  function buildWork(sticky, D, O) {
    var I = D < 760, L = D >= 1200;''','''  function buildWork(sticky, w, h) {
    // sizes are measured from the content box (inside the sticky padding)
    var I = …
```

- `Read` {"file_path": "$SCRATCH/shots/m_12000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_13800.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_14600.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/m_15200.jpg"}

## Claude
Desktop matches closely across all sections. Now tablet and phone.

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const dir='$SCRATCH/shots'; const out={}; for (const [nm,w,h,ys] of [['mt',820,1180,[0,2832,7080,12036,19824]],['mp',390,844,[0,2026,6077,11141,13673,15192]]]) { await page.setViewportSize({width:w,height:h}); await page.goto('http://127.0.0.1:2101/'); await page.waitForTimeout(2000); out[nm]=await page.evaluate(()=>document.documentElement.scrollHeight); for (const y of ys){ await page.evaluate(y=>window.scrollTo(0,y), y); await page.waitForTimeout(1000); aw …

- `Read` {"file_path": "$SCRATCH/shots/mp_00000.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/mp_06077.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/mp_13673.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/mt_07080.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/t_07080.jpg"}

## Claude
Tablet's work scene is identical too. Tracking down a small page-height gap on phone (+11px) and tablet (+3px).

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const res={}; for (const [w,h] of [[390,844],[820,1180]]) { await page.setViewportSize({width:w,height:h}); await page.goto('https://afterscroll.framer.website'); await page.waitForTimeout(2000); const a = await page.evaluate(()=>['About','Work','Stack Deck','Services','Contact'].map(n=>{const e=document.querySelector(`[data-framer-name=\"${n}\"]`); return n+':'+Math.round(e.getBoundingClientRect().height)}).concat(['footer:'+document.querySelector('footer').offsetHeight])); await page.goto('http://127.0.0.1:2101/'); await page.waitForTimeout(1500); const b = await  …

## Claude
Differences are just borders: Framer draws them as overlays that take no space. Switching to inset shadows.

- `Bash`
```
python3 - <<'EOF'
p='styles.css'; s=open(p).read()
s=s.replace(".step + .step { border-top: 1px solid var(--line-dark); }", ".step + .step { box-shadow: inset 0 1px 0 var(--line-dark); }")
s=s.replace("  border-top: 1px solid var(--line);\n  font-size: 14px;", "  box-shadow: inset 0 1px 0 var(--line);\n  font-size: 14px;")
s=s.replace("  .footer { padding: 28px 20px; }", "  .footer { padding: 24px 20px; }")
s=s.replace("  background: #fff;\n  border-bottom: 1px solid var(--line);\n}", "  background: #fff;\n  box-shadow: inset 0 -1px 0 var(--line);\n}")
open(p,'w').write(s)
EOF
grep -n 'inset 0 …
```

- `Read` {"file_path": "$SCRATCH/shots/mp_11141.jpg"}

- `Read` {"file_path": "$SCRATCH/shots/p_11141.jpg"}

## Claude
Phone deck matches exactly. Last check: page heights after the border fix, and the phone footer layout.

- `mcp__playwright__browser_run_code_unsafe` {"code": "async (page) => { const res={}; await page.setViewportSize({width:390,height:844}); await page.goto('https://afterscroll.framer.website'); await page.waitForTimeout(1500); res.origFooter = await page.evaluate(()=>[...document.querySelectorAll('footer p')].map(p=>{const r=p.getBoundingClientRect(); return [p.textContent, Math.round(r.x), Math.round(r.y - document.querySelector('footer').getBoundingClientRect().y)]})); for (const [w,h] of [[1440,900],[820,1180],[390,844]]) { await page.setViewportSize({width:w,height:h}); await page.goto('http://127.0.0.1:2101/'); await page.waitForTim …

## Claude
Page heights now match the original exactly at all three sizes (16025 / 21034 / 15668). Finishing up: favicon placeholder (stops a 404), RUN.md, and removing my tool scratch files from the repo.

- `Bash`
```
sed -i '' 's#  <link rel="stylesheet" href="styles.css" />#  <link rel="icon" href="data:," />\n  <link rel="stylesheet" href="styles.css" />#' index.html && grep -n 'icon' index.html && rm -rf .playwright-mcp && cat > RUN.md <<'EOF'
# Afterscroll — running the site

Static site with no build step and no dependencies: `index.html`, `styles.css`, `main.js`, and `assets/`.

## Start

```sh
python3 -m http.server 2101 --bind 127.0.0.1
```

Then open http://127.0.0.1:2101/

Any static file server works (for example `npx serve -l 2101 .`). Serve it over HTTP rather than opening the file directly so …
```

## Claude
I've rebuilt the Afterscroll site in this repo as a static site with no build step: `index.html`, `styles.css`, `main.js` and local `assets/`. Start it with `python3 -m http.server 2101 --bind 127.0.0.1` and open http://127.0.0.1:2101/. That's in `RUN.md`, and the server is running there now.

**How close it is:** I compared my build to the live site with screenshots at the same scroll positions at 1440, 820 and 390px wide. Hero, work list, stack deck, about, services and contact look virtually identical, and the page height matches exactly at all three sizes (16025, 21034 and 15668px). There were no JavaScript errors.

**How I got the motion to match:** the site's three scroll animations are Framer code components, and their source is readable in the site's published bundle. So I ported their math line for line into plain JavaScript instead of approximating by eye:
- **Hero:** blurred cards come together into a spinning cylinder, flatten into a tilted grid, fly off to the right, and the "Work that moves people." panel appears. The headline words fade and unblur in on load.
- **Work:** seven effects (carousel, ring, grid, roll, field, reveal, trail) switch as you scroll, linked to the "Selected work" list. It has the arrow on desktop and the underline on phone.
- **Stack deck:** cards fan in behind the moving red "Built to be remembered" line, land on the dark project board, and the "How a project runs" list fades in.
- Scroll smoothing, sizing per screen size, hover zooms, button and link hover colours, and the fade-up reveals on static sections all match the original. Visitors who have turned on reduced motion in their system settings get no smoothing and no reveals.

**Differences from the original:**
- I left out the "Made in Framer" and Framer Awards badges, since they're Framer's branding rather than part of the design.
- The fade-up reveals use an easing curve close to Framer's spring rather than a true spring.

The images and fonts are local copies downloaded from the original site. Nothing is committed yet; all the files are untracked in the repo.


---
result: success, 86 turns, $4.07 (API list price)
