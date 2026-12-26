const test = require('node:test');
const assert = require('node:assert');
const m = require('../src/motion-extract.js');

test('balanced braces skip brackets inside strings', () => {
  const s = 'x({a:"}",b:{c:1}}) rest';
  assert.strictEqual(m.grabBalanced(s, 2), '{a:"}",b:{c:1}}');
});

test('the builder is read from markers in the page', () => {
  assert.deepStrictEqual(m.detect('<script type="framer/appear"></script>', []), ['Framer']);
  assert.deepStrictEqual(m.detect('<html data-wf-page="1">', ['https://cdn.example/gsap.min.js']), ['Webflow', 'GSAP']);
  assert.deepStrictEqual(m.detect('<html>', []), ['hand-written HTML/CSS/JS']);
});

test('Framer appear effects list what changes, per breakpoint, with the transition', () => {
  const appear = { a1: { default: { initial: { opacity: 0.001, y: 40 }, animate: { opacity: 1, y: 0, transition: { type: 'spring', duration: 0.4, bounce: 0.2 } } },
    h2: { initial: { opacity: 0.001, y: 20 }, animate: { opacity: 1, y: 0, transition: { type: 'spring', duration: 0.4 } } } } };
  const html = `<script type="framer/appear" id="__framer__appearAnimationsContent">${JSON.stringify(appear)}</script>
    <script type="framer/appear" id="__framer__breakpoints">[{"hash":"h2","mediaQuery":"(max-width: 809.98px)"}]</script>`;
  const rows = m.extractFramerAppear(html);
  assert.strictEqual(rows.length, 2);
  assert.deepStrictEqual(rows[0], { id: 'a1', breakpoint: 'default', change: 'opacity 0.001→1, y 40→0', transition: '{"type":"spring","duration":0.4,"bounce":0.2}' });
  assert.strictEqual(rows[1].breakpoint, '(max-width: 809.98px)');
});

test('Framer bundles give transitions, style hover variants and literal effect values only', () => {
  const js = 'const t={bounce:.2,delay:0,duration:.4,type:`spring`};' +
    'variants:{"Ab12-hover":{opacity:.6},"Cd34-hover":{"data-framer-name":void 0},"Ef56-hover":{children:x,style:{"--c":1}}};' +
    '__framer__threshold:.5,__framer__presenceAnimate:hp,__framer__transformTargets:[{target:{opacity:1,x:0}}],';
  const out = m.extractFramerBundle(js);
  assert.deepStrictEqual([...out.transitions.keys()], ['{bounce:.2,delay:0,duration:.4,type:`spring`}']);
  assert.deepStrictEqual(out.hover.map((h) => h.variant), ['Ab12-hover']);
  assert.deepStrictEqual(out.effects.map((e) => e.prop), ['threshold', 'transformTargets']);
});

test('CSS motion is found inside media queries, after @charset and next to comments', () => {
  const css = `@charset "utf-8"; /* { not a rule } */ .a{transition:opacity .3s ease}
    @media (min-width: 800px){ .b:hover{background:red} .c{animation:spin 2s linear infinite;animation-timeline:view()} }
    @keyframes spin{from{transform:rotate(0)}to{transform:rotate(1turn)}} @property --angle{syntax:'<angle>';inherits:false;initial-value:0deg}`;
  const out = m.extractCss(css);
  assert.deepStrictEqual(out.transitions, [{ selector: '.a', value: 'transition:opacity .3s ease' }]);
  assert.deepStrictEqual(out.hovers.map((h) => h.selector), ['.b:hover (@media (min-width: 800px))']);
  assert.strictEqual(out.keyframes[0].name, 'spin');
  assert.strictEqual(out.timelines.length, 1);
  assert.strictEqual(out.properties[0].name, '--angle');
});

test('GSAP tweens and ScrollTrigger configs come out whole', () => {
  const js = 'gsap.to(el, { y: -40, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 80%", scrub: 1 } }); ScrollTrigger.create({ trigger: m, start: "top bottom" });';
  const out = m.extractGsap(js);
  assert.strictEqual(out.tweens.length, 1);
  assert.match(out.tweens[0], /power3\.out/);
  assert.strictEqual(out.scrollTriggers.length, 2);
});

test('Webflow interactions are counted by event, action and easing', () => {
  const js = '{"events":{"e-1":{"eventTypeId":"SCROLL_INTO_VIEW"}},"actionLists":{"a":{"actionTypeId":"TRANSFORM_MOVE","easing":"outQuart"}}}';
  assert.deepStrictEqual(m.extractWebflowIx2(js), { events: { SCROLL_INTO_VIEW: 1 }, actions: { TRANSFORM_MOVE: 1 }, easings: { outQuart: 1 } });
  assert.strictEqual(m.extractWebflowIx2('var a=1'), null);
});

test('springs, element.animate calls and motion hints are picked from any script', () => {
  const js = 'motion({type:"spring",stiffness:300,damping:30}); el.animate([{opacity:0},{opacity:1}],{duration:400}); requestAnimationFrame(f);';
  const out = m.extractGenericJs(js);
  assert.strictEqual(out.springs.length, 1);
  assert.strictEqual(out.waapi.length, 1);
  assert.strictEqual(out.hints.requestAnimationFrame, 1);
});

test('an escaped quote in a class name does not end the reading of a stylesheet', () => {
  const css = ".before\\:content-\\[\\'\\'\\]{--c:''}@layer utilities{.x\\:\\[\\'\\]{color:red}.y{transition:opacity .2s}}@keyframes spin{to{rotate:1turn}}";
  const out = m.extractCss(css);
  assert.deepStrictEqual(out.keyframes.map((k) => k.name), ['spin']);
  assert.strictEqual(out.transitions.length, 1);
});

test('a stylesheet that cannot be read to its end takes nothing from the next one', () => {
  const out = m.extractCss(['.a{color:red', '@keyframes fade{to{opacity:0}}']);
  assert.deepStrictEqual(out.keyframes.map((k) => k.name), ['fade']);
  assert.ok(m.cssRules('.a{color:red').cutShort && !m.cssRules('.a{color:red}').cutShort);
});

test('GSAP is read under the names a bundler gives it, and a rule in two stylesheets is one rule', () => {
  const { extractGsap: gsap, extractCss: css } = require('../src/motion-extract.js');
  const { tweens } = gsap('n.default.to(".a",{y:20,duration:.6,ease:"power2.out"});t.fromTo(e,{yPercent:100},{yPercent:0});Array.from({length:3});r.from(x,"utf8")');
  assert.deepStrictEqual(tweens, ['.to(".a",{y:20,duration:.6,ease:"power2.out"})', '.fromTo(e,{yPercent:100},{yPercent:0})']);
  assert.strictEqual(css(['a{transition:color 1s}', 'a{transition:color 1s}']).transitions.length, 1);
});
