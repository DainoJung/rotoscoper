// Shared look and behaviour of every gallery page: one stylesheet and one script, inlined by layout().

export const CSS = `
:root{--bg:#fff;--sunk:#f4f4f2;--sunk2:#eaeae7;--panel:#fff;--ink:#111;--soft:#6b6b69;--faint:#a3a3a0;--line:#ebebe8;--accent:#111;--on:#fff;--hover:rgba(17,17,17,.05);--ok:#1c7f46;--bad:#c9302b;--shadow:0 1px 2px rgba(0,0,0,.05),0 14px 44px rgba(0,0,0,.09);--ease:cubic-bezier(.2,.7,.2,1);color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#0b0b0b;--sunk:#161616;--sunk2:#202020;--panel:#121212;--ink:#f2f2ef;--soft:#9c9c98;--faint:#5f5f5c;--line:#242423;--accent:#f2f2ef;--on:#0b0b0b;--hover:rgba(255,255,255,.07);--ok:#52c987;--bad:#ff6b63;--shadow:0 1px 2px rgba(0,0,0,.5),0 14px 44px rgba(0,0,0,.5);color-scheme:dark}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:inherit;text-decoration:none}button{font:inherit;color:inherit}img{max-width:100%}
code,kbd,.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
p code,li code,.prose code{font-size:.9em;background:var(--sunk);padding:1px 6px;border-radius:6px}
:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.wrap{max-width:1200px;margin:0 auto;padding:0 32px}
template{display:none!important}
/* phone menu on the home page (Mobbin's two-line burger, opening a full-screen sheet) */
.hd-burger{display:none;place-items:center;width:40px;height:40px;margin-right:-6px;border:0;border-radius:12px;background:none;cursor:pointer;color:var(--ink)}
.burger{position:relative;display:block;width:28px;height:28px}
.burger i{position:absolute;left:4px;top:13px;width:20px;height:2px;border-radius:9999px;background:currentColor;transform:translateY(-4.5px);transition:transform .3s cubic-bezier(.33,1,.68,1)}
.burger i+i{transform:translateY(4.5px)}
.menu-open .burger i{transform:rotate(45deg)}.menu-open .burger i+i{transform:rotate(-45deg)}
.mnav{position:fixed;inset:0;z-index:29;display:flex;flex-direction:column;justify-content:space-between;padding:88px 20px calc(24px + env(safe-area-inset-bottom));background:var(--bg);overflow:auto;animation:mnav .3s cubic-bezier(.33,1,.68,1)}
.mnav[hidden]{display:none!important}
.mnav-links{display:flex;flex-direction:column}
.mnav-links a{display:flex;align-items:center;justify-content:space-between;padding:16px 4px;border-bottom:1px solid var(--line);font-size:28px;font-weight:650;letter-spacing:-.03em;animation:mnavIn .45s cubic-bezier(.33,1,.68,1) both;animation-delay:calc(var(--i) * 40ms + 60ms)}
.mnav-links a svg{width:22px;height:22px;color:var(--soft)}
.mnav-acts{display:grid;gap:10px;padding-top:24px}.mnav-acts .btn{width:100%;height:50px;font-size:16px}.mnav-acts form{margin:0}
.menu-open,.menu-open body{overflow:hidden}
.menu-open .hd{background:var(--bg)}
@keyframes mnav{from{opacity:0}to{opacity:1}}
@keyframes mnavIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (max-width:899px){.hd.home .hd-burger{display:grid}}
@media (min-width:900px){.mnav{display:none!important}}

/* sign in: Mobbin's sign-up, value for value (mobbin-rebuild/public/signup.css) */
.su{display:flex;min-height:100vh;padding:0;max-width:none}
.su-left{display:flex;flex:1 1 0%;width:100%;justify-content:center}
.su-in{display:flex;flex-direction:column;align-items:stretch;width:100%;gap:40px;padding:64px 24px 48px}
.su-logo{align-self:center;display:grid;color:var(--ink)}.su-logo svg{width:auto;height:28px}
.su-h{margin:0;text-align:center;text-wrap:balance;font-size:32px;line-height:36px;font-weight:650;letter-spacing:-.02em}
.su-sub{margin:0;padding-top:12px;text-align:center;font-size:14px;line-height:20px;letter-spacing:.2px;color:var(--soft)}
.su-auth{display:flex;flex-direction:column;align-items:stretch;gap:16px}
.pbtn{display:block;width:100%;height:44px;border:0;margin:0;font-family:inherit;padding:0 16px;border-radius:9999px;font-size:16px;font-weight:600;line-height:44px;letter-spacing:.2px;text-align:center;white-space:nowrap;cursor:pointer;transition:color .15s cubic-bezier(0,0,.2,1),background-color .15s cubic-bezier(0,0,.2,1),box-shadow .15s}
.pbtn>span{display:flex;align-items:center;justify-content:center;column-gap:8px;height:100%}.pbtn svg{flex:none;width:20px;height:20px}
.pbtn-dark{background:var(--accent);color:var(--on)}.pbtn-dark:hover{opacity:.88}
.pbtn-line{color:var(--ink);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink) 16%,transparent)}.pbtn-line:hover{background:var(--hover);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink) 24%,transparent)}
.su-or{display:flex;height:20px;align-items:center}.su-or hr{flex:1;height:0;margin:0;border:0;border-top:1px solid var(--line)}.su-or span{flex:none;width:44px;text-align:center;font-size:14px;line-height:20px;font-weight:600;color:var(--soft)}
.su-terms{margin:0;text-align:center;font-size:12px;line-height:16px;letter-spacing:.2px;color:var(--soft)}
.su-terms a,.su-login a{color:inherit;text-decoration:underline;text-underline-offset:16%;text-decoration-thickness:.07em}
.su-oauth{display:grid;gap:12px}
.su-form{display:flex;flex-direction:column;align-items:stretch;gap:16px;margin:0}
.su-input{height:48px;padding:12px 16px;border-radius:16px;border:0;outline:0;background:color-mix(in srgb,var(--ink) 8%,transparent);color:var(--ink);font:inherit;font-size:16px;line-height:22px;font-weight:600;letter-spacing:.2px;box-shadow:inset 0 0 0 0 transparent;transition:box-shadow .15s}
.su-input::placeholder{color:#878787;font-weight:450;opacity:1}.su-input:focus{box-shadow:inset 0 0 0 2px var(--ink)}
.su-who{display:flex;align-items:center;justify-content:space-between;gap:12px;height:48px;padding:0 16px;border-radius:16px;background:color-mix(in srgb,var(--ink) 8%,transparent);font-size:16px;font-weight:600}.su-who span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.su-who a{flex:none;font-size:14px;color:var(--soft);text-decoration:underline;text-underline-offset:16%}
.su-err{margin:0;text-align:center;color:var(--bad);font-size:14px}
.su-login{margin:0;text-align:center;font-size:14px;line-height:20px;letter-spacing:.2px;color:var(--soft)}.su-login a{font-weight:600;text-decoration:none;color:var(--ink)}
.su-trust{display:flex;flex-direction:column;gap:24px}.su-trust p{margin:0;text-align:center;font-size:14px;line-height:20px;color:var(--faint)}
.su-logos{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 28px;font-size:15.5px;font-weight:700;letter-spacing:-.03em;color:#8a8a87}
.wm{display:inline-flex;align-items:center;height:28px;white-space:nowrap}.wm .ag{width:18px;height:18px;margin-right:5px}.wm img{display:block;height:22px;width:auto;filter:brightness(0) opacity(.42)}
@media (prefers-color-scheme:dark){.wm img{filter:brightness(0) invert(1) opacity(.5)}}
.su-right{position:relative;display:none;flex:1 1 0%;height:100vh;position:sticky;top:0;overflow:hidden;background:var(--sunk);pointer-events:none;user-select:none}
.su-rows{display:flex;flex-direction:column}
.su-row{display:flex;gap:12px;transform-origin:0 0}
.su-fwd{animation:350s linear infinite suMarquee}.su-bwd{animation:350s linear infinite suMarqueeRev}
.su-tile{flex:none;width:23vw;height:calc(15vw + 20px);display:grid;place-items:center}
.su-tile img{display:block;width:100%;height:14.4vw;object-fit:cover;object-position:top;border-radius:12px;background:var(--panel);box-shadow:0 0 0 1px color-mix(in srgb,var(--ink) 8%,transparent)}
@keyframes suMarquee{0%,50%,to{transform:rotate(-45deg) translate(-20%,-20%)}25%{transform:rotate(-45deg) translate(-5%,-20%)}75%{transform:rotate(-45deg) translate(-35%,-20%)}}
@keyframes suMarqueeRev{0%,50%,to{transform:rotate(-45deg) translate(-20%,-20%)}25%{transform:rotate(-45deg) translate(-35%,-20%)}75%{transform:rotate(-45deg) translate(-5%,-20%)}}
@media (min-width:720px){.su-in{justify-content:center;max-width:474px;gap:48px;padding-top:48px}.su-auth{gap:24px}.su-right{display:flex}}
@media (prefers-reduced-motion:reduce){.su-fwd,.su-bwd{animation:none;transform:rotate(-45deg) translate(-20%,-20%)}}

.mark.pic{background:var(--panel);color:transparent;box-shadow:inset 0 0 0 1px var(--line)}.mark img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ag{display:inline-block;flex:none;width:1em;height:1em;margin-right:.35em;vertical-align:-.12em}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}

/* header */
.hd{position:sticky;top:0;z-index:30;background:color-mix(in srgb,var(--bg) 86%,transparent);-webkit-backdrop-filter:saturate(1.4) blur(14px);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid transparent;transition:border-color .2s}
.hd.scrolled{border-bottom-color:var(--line)}
.hd-in{display:flex;align-items:center;gap:28px;height:72px;margin:0 auto;padding:0 32px}
.hd.home .hd-in{max-width:1200px;transition:height .3s var(--ease)}.hd.home.scrolled .hd-in{height:64px}
.brand{display:flex;align-items:center;gap:8px;font-weight:720;font-size:21px;letter-spacing:-.04em;flex:none}
.brand small{font-size:12px;font-weight:550;letter-spacing:0;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:1px 8px;margin-left:2px}
.hd-nav{display:flex;gap:22px;font-size:15px;font-weight:560}
.hd-nav a{color:var(--ink);transition:color .15s}.hd-nav a:hover{color:var(--soft)}.hd-nav a.on{color:var(--ink);text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}
.hd-search{flex:1;max-width:520px;margin:0 auto;display:flex;align-items:center;gap:10px;height:44px;padding:0 8px 0 16px;border-radius:999px;background:var(--sunk);color:var(--soft);transition:background .15s}
.hd-search:hover{background:var(--sunk2)}.hd-search>svg{width:18px;height:18px;flex:none}
.hd-search input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:15px;color:var(--ink)}.hd-search input::placeholder{color:var(--soft)}
kbd{font-size:11px;border:1px solid var(--line);border-radius:6px;padding:2px 6px;color:var(--soft);background:var(--panel)}
.hd-right{display:flex;align-items:center;gap:10px;margin-left:auto;flex:none}
.hd-search+.hd-right{margin-left:0}
.hd-link{font-size:15px;font-weight:560;padding:0 6px}.hd-link:hover{color:var(--soft)}
.hd-sep{width:1px;height:22px;background:var(--line)}
.ib{display:grid;place-items:center;width:40px;height:40px;border-radius:999px;border:0;background:none;cursor:pointer;color:var(--ink);transition:background .15s}
.ib:hover{background:var(--hover)}.ib svg{width:20px;height:20px}
.ib.q{display:none}
.me{position:relative}.me summary{list-style:none;cursor:pointer;display:grid;place-items:center;width:40px;height:40px;border-radius:999px}.me summary::-webkit-details-marker{display:none}
.me summary img,.av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--sunk2);font-weight:650;font-size:14px;object-fit:cover;transition:opacity .15s}.me summary:hover img{opacity:.85}
.menu{position:absolute;right:0;top:calc(100% + 12px);width:240px;background:var(--panel);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow);padding:6px;animation:pop .16s var(--ease)}
.menu .who{padding:10px 12px;font-size:13px;color:var(--soft);border-bottom:1px solid var(--line);margin-bottom:6px;overflow:hidden;text-overflow:ellipsis}.menu .who b{display:block;color:var(--ink);font-size:14px}
.menu a,.menu button{display:flex;width:100%;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;border:0;background:none;font-size:14px;text-align:left;cursor:pointer}
.menu a:hover,.menu button:hover{background:var(--hover)}.menu form{margin:0}
.menu svg{width:18px;height:18px;flex:none}
@keyframes pop{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:none}}

/* buttons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 20px;border-radius:999px;border:0;background:var(--sunk);color:var(--ink);font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .15s,opacity .15s,transform .15s}
.btn:hover{background:var(--sunk2)}.btn:active{transform:scale(.97)}
.btn.dark{background:var(--accent);color:var(--on)}.btn.dark:hover{opacity:.86}
.btn.small{height:36px;padding:0 15px;font-size:14px}
.btn.line{background:none;box-shadow:inset 0 0 0 1px var(--line)}.btn.line:hover{background:var(--hover)}
.btn svg{width:16px;height:16px;transition:transform .2s var(--ease)}.btn:hover .arrow{transform:translateX(3px)}
.cmd{display:inline-flex;align-items:center;gap:12px;height:44px;padding:0 6px 0 18px;border-radius:999px;border:0;background:var(--sunk);font:13.5px ui-monospace,SFMono-Regular,Menlo,monospace;cursor:pointer;color:var(--ink);max-width:100%}
.cmd span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cmd i{font-style:normal;color:var(--faint)}
.cmd b{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--panel);flex:none;transition:transform .15s}.cmd:hover b{transform:scale(1.08)}.cmd svg{width:15px;height:15px}
.cmd .done,.cmd.copied .copy{display:none}.cmd.copied .done{display:block}

/* main */
main{display:block}
main.page{max-width:1200px;margin:0 auto;padding:8px 32px 96px}
main.app{max-width:1728px;margin:0 auto;padding:8px 32px 96px}
h1{font-size:clamp(30px,4vw,48px);letter-spacing:-.04em;line-height:1.05;margin:32px 0 10px;font-weight:700}
h2{font-size:22px;letter-spacing:-.025em;margin:0 0 18px;font-weight:650}
.lede{color:var(--soft);max-width:680px;margin:0 0 32px;font-size:17px}
.hint{color:var(--soft);font-size:13px}
.empty{padding:72px 24px;color:var(--soft);text-align:center;border-radius:24px;background:var(--sunk)}
.empty b{display:block;color:var(--ink);font-size:18px;margin-bottom:6px}
.note{color:var(--soft);font-size:13px;margin-top:56px;padding-top:20px;border-top:1px solid var(--line);max-width:780px}
.note a{text-decoration:underline;text-underline-offset:2px}
details summary{cursor:pointer}
textarea{width:100%;max-width:520px;min-height:90px;margin:10px 0;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--panel);color:inherit;font:inherit}
.prose{max-width:680px;font-size:16.5px}.prose h2{font-size:20px;margin:34px 0 8px}.prose p{margin:0 0 14px;color:var(--soft)}.prose p a{color:var(--ink);text-decoration:underline;text-underline-offset:2px}
.flash{background:var(--sunk);border-radius:14px;padding:12px 16px;margin:16px 0}

/* cards */
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 20px}
@media (max-width:1199px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:719px){.grid{grid-template-columns:1fr}}
.tile{position:relative;min-width:0}.sc-box{position:relative}
.sc-media,.xc-media{position:relative;display:block;border-radius:24px;background:var(--sunk);overflow:hidden;transition:background .3s cubic-bezier(0,0,.2,1)}
.tile:hover .sc-media,.tile:hover .xc-media{background:var(--sunk2)}
.sc-media{aspect-ratio:1.6/1}
.sc-track{position:absolute;inset:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.sc-track::-webkit-scrollbar{display:none}
.sc-slide{flex:0 0 100%;scroll-snap-align:center;display:grid;place-items:center;padding:7% 9%}
.sc-slide img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:10px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 8px 24px rgba(0,0,0,.1);background:var(--panel)}
.sc-arrow{position:absolute;top:50%;z-index:2;display:grid;place-items:center;width:36px;height:36px;margin-top:-18px;border-radius:50%;border:0;background:color-mix(in srgb,var(--panel) 88%,transparent);box-shadow:0 2px 10px rgba(0,0,0,.12);cursor:pointer;opacity:0;transition:opacity .3s,transform .15s}
.sc-arrow:active{transform:scale(.92)}.sc-arrow svg{width:16px;height:16px}.sc-arrow.prev{left:12px}.sc-arrow.next{right:12px}.sc-arrow[disabled]{visibility:hidden}
.sc-dots{position:absolute;left:0;right:0;bottom:12px;z-index:2;display:flex;justify-content:center;gap:5px;opacity:0;transition:opacity .3s;pointer-events:none}
.sc-dots i{width:6px;height:6px;border-radius:50%;background:var(--ink);opacity:.2;transition:opacity .2s}.sc-dots i.on{opacity:.75}
.tile:hover .sc-arrow,.tile:hover .sc-dots,.tile:focus-within .sc-arrow{opacity:1}
@media (hover:none){.sc-dots{opacity:1}.sc-arrow{display:none}}
.meta{display:flex;align-items:center;gap:12px;padding:14px 4px 0;min-width:0}
.meta div{min-width:0}.meta b{display:block;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.meta span{display:block;color:var(--soft);font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mark{position:relative;overflow:hidden;font-style:normal;flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:11px;background:var(--accent);color:var(--on);font-weight:700;font-size:17px;letter-spacing:-.02em;text-transform:uppercase}
.xc-media{aspect-ratio:16/10;padding:6%}
.xc-media img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:10px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 8px 24px rgba(0,0,0,.1);background:var(--panel);transition:transform .4s var(--ease)}
.tile:hover .xc-media img{transform:translateY(-3px)}
.lock{display:inline-flex;align-items:center;gap:4px}
.badge{position:absolute;top:14px;left:14px;z-index:2;padding:3px 9px;border-radius:8px;font-size:12px;font-weight:600;background:color-mix(in srgb,var(--panel) 90%,transparent);color:var(--ink)}
.save{position:absolute;top:12px;right:12px;z-index:3;display:grid;place-items:center;width:36px;height:36px;border-radius:999px;border:0;background:color-mix(in srgb,var(--panel) 90%,transparent);color:var(--ink);cursor:pointer;opacity:0;transition:opacity .2s,transform .15s;box-shadow:0 2px 10px rgba(0,0,0,.08)}
.tile:hover .save,.save.on,.save:focus-visible{opacity:1}.save:active{transform:scale(.92)}
@media (hover:none){.save{opacity:1}}
.save svg{width:16px;height:16px}.save.on{background:var(--accent);color:var(--on)}
.save.text{position:static;opacity:1;width:auto;height:44px;padding:0 18px;gap:8px;display:inline-flex;font-size:15px;font-weight:600;box-shadow:none;background:var(--sunk)}
.save.text:hover{background:var(--sunk2)}.save.text.on{background:var(--accent)}
.save.text.small{height:32px;padding:0 12px;font-size:13px}.save.text.dark{background:var(--accent);color:var(--on)}.save.text.dark:hover{opacity:.86}.sec:hover .save,.sec .save.on{opacity:1}.vw-save .save{opacity:1}

/* discover */
.dx-top{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;padding:28px 0 56px}.dx-col h3:empty::before{content:"\\00a0"}.dx-col a.zero{color:var(--faint)}
.dx-col h3{margin:0 0 10px;font-size:14px;font-weight:500;color:var(--soft)}
.dx-col a{display:block;width:max-content;max-width:100%;font-size:clamp(20px,1.9vw,26px);font-weight:600;letter-spacing:-.025em;line-height:1.3;transition:opacity .2s cubic-bezier(.25,.1,.35,1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dx-col a sup{font-size:12px;font-weight:500;color:var(--soft);margin-left:4px;letter-spacing:0}
.dx-col:hover a{opacity:.35}.dx-col a:hover{opacity:1}
.dx-head{padding:28px 0 20px}.dx-head h1{margin:0 0 4px;font-size:clamp(28px,3vw,40px)}.dx-head p{margin:0;color:var(--soft)}
.dx-head a{text-decoration:underline;text-underline-offset:3px}
.dx-bar{position:sticky;top:72px;z-index:20;display:flex;align-items:center;gap:20px;min-height:64px;margin:0 -32px;padding:10px 32px;background:color-mix(in srgb,var(--bg) 92%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.seg{position:relative;display:inline-flex;padding:4px;border-radius:999px;background:var(--sunk);flex:none}
.seg a,.seg button{position:relative;z-index:1;padding:6px 14px;border-radius:999px;border:0;background:none;font-size:14px;font-weight:600;color:var(--soft);cursor:pointer;transition:color .2s cubic-bezier(.4,0,.2,1)}
.seg .on{color:var(--ink)}
.seg-pill{position:absolute;z-index:0;top:4px;bottom:4px;left:0;border-radius:999px;background:var(--panel);box-shadow:0 1px 3px rgba(0,0,0,.1);transition:transform .2s cubic-bezier(.4,0,.2,1),width .2s cubic-bezier(.4,0,.2,1)}
.seg:not(.ready) .on{background:var(--panel);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.vr{width:1px;height:24px;background:var(--line);flex:none}
.sorts{display:flex;gap:22px;overflow-x:auto;scrollbar-width:none}.sorts::-webkit-scrollbar{display:none}
.sorts a{position:relative;padding:8px 0;font-size:15px;font-weight:560;color:var(--soft);white-space:nowrap;transition:color .15s}
.sorts a:hover,.sorts a.on{color:var(--ink)}.sorts a.on::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:var(--ink)}
.dx-count{margin-left:auto;color:var(--soft);font-size:14px;white-space:nowrap}
.chips{display:flex;gap:8px;overflow-x:auto;padding:4px 0 24px;scrollbar-width:none;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 56px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 56px),transparent)}.chips::after{content:"";flex:0 0 40px}.chips::-webkit-scrollbar{display:none}
.chips a{flex:none;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;background:var(--sunk);font-size:14px;font-weight:560;transition:background .15s,color .15s}
.chips a:hover{background:var(--sunk2)}.chips a.on{background:var(--accent);color:var(--on)}.chips a span{opacity:.55;font-weight:500}
.pager{display:flex;justify-content:center;margin-top:48px}
#library.loading .grid{opacity:.5;transition:opacity .2s}
.totop{position:fixed;right:24px;bottom:24px;z-index:25;opacity:0;transform:translateY(8px);pointer-events:none;transition:opacity .2s,transform .2s;box-shadow:var(--shadow);background:var(--panel)}
.totop.show{opacity:1;transform:none;pointer-events:auto}

/* search dialog */
.sd{position:fixed;inset:0;z-index:60}
.sd[hidden]{display:none!important}
.sd-back{position:absolute;inset:0;background:rgba(10,10,10,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);animation:fade .15s ease-out}
.sd-panel{position:relative;width:min(760px,calc(100% - 32px));max-height:calc(100vh - 192px);margin:96px auto 0;display:flex;flex-direction:column;background:var(--panel);border-radius:24px;box-shadow:0 12px 80px rgba(0,0,0,.25);overflow:hidden;animation:rise .18s var(--ease)}
.sd-field{display:flex;align-items:center;gap:12px;height:64px;padding:0 20px;border-bottom:1px solid var(--line)}
.sd-field svg{width:20px;height:20px;color:var(--soft);flex:none}
.sd-field input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:18px;color:var(--ink)}
.sd-body{overflow:auto;padding:14px}
.sd-h{margin:10px 8px 8px;font-size:13px;font-weight:500;color:var(--soft)}
.sd-chips{display:flex;flex-wrap:wrap;gap:8px;padding:0 6px 8px}
.sd-chips a{display:inline-flex;gap:6px;align-items:center;height:34px;padding:0 13px;border-radius:999px;background:var(--sunk);font-size:14px;font-weight:560}
.sd-chips a span{opacity:.5}
.sd-row{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 10px;border-radius:16px;font-size:15px}
.sd-row img{width:72px;height:45px;object-fit:cover;object-position:top;border-radius:8px;background:var(--sunk);flex:none}
.sd-row .ico{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--sunk);flex:none}.sd-row .ico svg{width:18px;height:18px}
.sd-row div{min-width:0}.sd-row b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sd-row span{display:block;color:var(--soft);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd [aria-selected="true"]{background:var(--hover)}.sd-chips a[aria-selected="true"]{background:var(--sunk2);box-shadow:inset 0 0 0 1.5px var(--ink)}
.sd-none{padding:28px 10px;color:var(--soft);text-align:center}
@keyframes fade{from{opacity:0}}@keyframes rise{from{opacity:0;transform:translateY(6px)}}
body.locked{overflow:hidden}

/* home */
.hd.home .join{opacity:0;transform:translateY(-4px);pointer-events:none;transition:opacity .25s,transform .25s}
.hd.home.scrolled .join{opacity:1;transform:none;pointer-events:auto}
@media (max-width:719px){.hd.home .join{opacity:1;transform:none;pointer-events:auto}.hd.home .hd-link{display:none}}
.hd-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:999px;color:var(--ink);transition:background .15s}.hd-icon:hover{background:var(--hover)}.hd-icon svg{width:19px;height:19px}
.hero{padding:152px 0 0;text-align:center}
.hx{font-size:clamp(46px,6.6vw,88px);line-height:1.04;letter-spacing:-.045em;font-weight:700;margin:0 auto;max-width:1000px}
/* the headline's logo tiles, after Mobbin's hero (its measured sizes and timings): each line rises out of a blur, then a
   space opens in it and a tile pops in; the tiles then turn over one at a time, a random one every 2s */
.hx{--icon:.85em;--drop:.075em;--gap:.2em;--closed:.194em}
.hl{display:block;margin:-24px;padding:24px;animation:hlIn .5s backwards}.hl:nth-child(2){animation-delay:60ms}.hl:nth-child(3){animation-delay:.12s}
@keyframes hlIn{0%{opacity:.15;filter:blur(8px);transform:translateY(.25em)}}
.slot{position:relative;display:inline-block;height:0;width:var(--closed);animation:slotOpen 260ms cubic-bezier(.16,1,.3,1) var(--d) both}
@keyframes slotOpen{from{width:var(--closed)}to{width:calc(var(--icon) + 2 * var(--gap))}}
.slot-in{position:absolute;left:50%;bottom:calc(-1 * var(--drop));width:var(--icon);height:var(--icon);transform:translateX(-50%);animation:slotIn 440ms ease-out calc(var(--d) + 90ms) both}
@keyframes slotIn{0%{opacity:0;transform:translateX(-50%) scale(.72);filter:blur(7px)}45%{opacity:1;transform:translateX(-50%) scale(1.02);filter:blur(0)}68%{transform:translateX(-50%) scale(.995)}85%{transform:translateX(-50%) scale(1.001)}to{opacity:1;transform:translateX(-50%) scale(1);filter:blur(0)}}
.ic{position:relative;display:block;width:100%;height:100%;padding:0;border:0;background:none;border-radius:22%;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ic .mark{position:absolute;inset:0;width:100%;height:100%;border-radius:22%;font-size:.42em;letter-spacing:0;opacity:0;transform:scale(.78);filter:blur(7px)}
.ic .mark.pic{background:none;box-shadow:none;overflow:visible}
.ic .mark img{border-radius:22%}
/* a hairline over each logo keeps a dark one from sinking into a dark page, as app icons do */
.ic .mark::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);pointer-events:none}
@media (prefers-color-scheme:dark){.ic .mark::after{box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}}
.ic .mark.on{opacity:1;transform:none;filter:none}
@media (prefers-reduced-motion:reduce){.hl,.slot,.slot-in{animation:none}.slot{width:calc(var(--icon) + 2 * var(--gap))}}
.hero .sub{font-size:clamp(17px,1.5vw,20px);line-height:1.45;color:var(--soft);max-width:620px;margin:32px auto 48px}
.ctas{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center}
.demo{margin:96px auto 0;max-width:1200px;padding:40px 40px 0;border-radius:32px;background:var(--sunk);overflow:hidden}
.demo-app{position:relative;height:640px;border-radius:18px 18px 0 0;background:var(--panel);box-shadow:var(--shadow);overflow:hidden;font-size:13px}
.app-hd{position:relative;z-index:2;display:flex;align-items:center;gap:18px;height:60px;padding:0 22px;background:var(--panel);border-bottom:1px solid var(--line)}
.app-hd .brand{font-size:16px}.app-hd .brand svg{width:auto;height:13px}
.app-hd nav{display:flex;gap:14px;font-weight:600}.app-hd nav span{color:var(--faint)}
.app-q{flex:1;max-width:340px;margin:0 auto;height:34px;border-radius:999px;background:var(--sunk);display:flex;align-items:center;gap:8px;padding:0 14px;color:var(--soft)}.app-q svg{width:15px;height:15px}
.app-me{display:flex;gap:12px;align-items:center}.app-me svg{width:17px;height:17px}.app-me i{width:28px;height:28px;border-radius:50%;background:var(--sunk2)}
.app-body{position:absolute;left:0;right:0;top:60px;padding:22px 22px 0;animation:scrollapp 28s var(--ease) infinite}
.demo-app:hover .app-body{animation-play-state:paused}
@keyframes scrollapp{0%,12%{transform:none}46%,58%{transform:translateY(calc(-1 * var(--dy,300px)))}92%,100%{transform:none}}
.app-cols{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:26px}
.app-cols h4{margin:0 0 6px;font-size:11.5px;font-weight:500;color:var(--soft)}.app-cols b{display:block;font-size:17px;letter-spacing:-.02em;line-height:1.35}
.app-bar{display:flex;gap:14px;align-items:center;margin-bottom:14px}.app-bar .seg{transform:scale(.85);transform-origin:left center;margin-right:-24px}.app-bar span{font-weight:600;color:var(--faint)}.app-bar span.on{color:var(--ink)}
.app-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.app-grid a{display:block}.app-grid .sh{display:block;aspect-ratio:1.6/1;border-radius:14px;background:var(--sunk);padding:6% 8%}
.app-grid img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:6px;box-shadow:0 3px 10px rgba(0,0,0,.1)}
.app-grid p{margin:8px 2px 0;font-weight:600;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.demo-app::after{content:"";position:absolute;left:0;right:0;bottom:0;height:90px;background:linear-gradient(transparent,var(--panel));pointer-events:none;z-index:1}
.agents{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:14px 48px;padding:64px 32px 72px;max-width:1200px;margin:0 auto;border-bottom:1px solid var(--line)}
.agents span{font-size:21px;font-weight:650;letter-spacing:-.03em;color:var(--faint)}
.pb{padding:176px 0 0}
.pb h2,.big{font-size:clamp(32px,3.4vw,46px);line-height:1.08;letter-spacing:-.04em;font-weight:700;margin:0}
.pb .says{font-size:clamp(26px,2.8vw,40px);line-height:1.15;letter-spacing:-.035em;font-weight:620;color:var(--faint);max-width:900px;margin:40px 0 0}
.tw{display:flex;align-items:center;gap:16px;margin:72px 0 28px;font-size:clamp(28px,3vw,40px);font-weight:650;letter-spacing:-.035em;min-height:1.2em}
.tw svg{width:.9em;height:.9em;flex:none}
.caret{display:inline-block;width:3px;height:1em;margin-left:-10px;background:var(--ink);animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.ticker{overflow:hidden;padding:4px 0 8px;-webkit-mask-image:linear-gradient(to right,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)}
.ticker-track{display:flex;gap:16px;width:max-content;animation:tick 60s linear infinite;transition:opacity .35s}
.ticker-track.swap{opacity:0}.ticker:hover .ticker-track{animation-play-state:paused}
.ticker a{flex:none;width:300px;aspect-ratio:1.6/1;border-radius:20px;background:var(--sunk);padding:16px 20px;transition:background .3s}.ticker a:hover{background:var(--sunk2)}
.ticker img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.1)}
@keyframes tick{to{transform:translateX(-50%)}}
.lib{padding:176px 0 0;text-align:center}
.lib .big{margin-bottom:56px}
.lib-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;text-align:center}
.lib-tile{position:relative;display:block;height:340px;padding:24px 0 0;border-radius:24px;background:var(--sunk);overflow:hidden;transition:background .3s cubic-bezier(0,0,.2,1)}
.lib-tile:hover{background:var(--sunk2)}
.lib-tile b{display:block;font-size:20px;letter-spacing:-.02em;font-weight:650}
.lib-tile .vis{position:absolute;left:0;right:0;top:76px;bottom:0;transition:transform .5s var(--ease)}
.lib-tile:hover .vis{transform:translateY(-8px)}
.vis img,.vis .pane{position:absolute;display:block;object-fit:cover;object-position:top;border-radius:10px;background:var(--panel);box-shadow:0 2px 6px rgba(0,0,0,.06),0 16px 36px rgba(0,0,0,.14)}
.fan img{width:62%;aspect-ratio:1.6/1;left:19%;top:44px;transition:transform .5s var(--ease)}
.fan img:nth-child(1){transform:translate(-26%,-6px) rotate(-8deg) scale(.86)}.fan img:nth-child(2){transform:translate(26%,-6px) rotate(8deg) scale(.86)}
.lib-tile:hover .fan img:nth-child(1){transform:translate(-32%,-10px) rotate(-11deg) scale(.86)}.lib-tile:hover .fan img:nth-child(2){transform:translate(32%,-10px) rotate(11deg) scale(.86)}
.mosaic{display:grid;grid-template-columns:1fr 1fr;gap:10px;position:absolute;left:12%;right:12%;top:20px}
.mosaic img{position:static;width:100%;aspect-ratio:1.5/1}
.cloud{position:absolute;left:8%;right:8%;top:24px;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.cloud span{display:inline-flex;gap:6px;height:34px;align-items:center;padding:0 14px;border-radius:999px;background:var(--panel);font-size:14px;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.06)}
.cloud span i{font-style:normal;color:var(--faint);font-weight:500}.cloud span.dim{color:var(--faint)}
.devs .desk{left:9%;width:66%;aspect-ratio:1.5/1;top:30px}.devs .ph{right:9%;width:24%;aspect-ratio:9/19;top:62px;border:5px solid var(--ink);border-radius:18px;object-position:left top}
.codev{left:10%;right:10%;top:22px;bottom:-20px;display:flex!important;overflow:hidden;text-align:left;font:11px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace}
.codev ul{list-style:none;margin:0;padding:12px 10px;width:36%;border-right:1px solid var(--line);color:var(--soft)}.codev li{padding:2px 6px;border-radius:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.codev li.on{background:var(--accent);color:var(--on)}
.codev div{flex:1;padding:14px;background:#0e0e0e}.codev i{display:block;height:7px;border-radius:4px;margin:0 0 9px;background:#3a3a38}.codev i:nth-child(3n){background:#5b7f6a}.codev i:nth-child(4n){background:#8a6d4e}
.saves .pane{width:52%;aspect-ratio:1.6/1;left:24%;overflow:hidden}.saves .pane img{position:static;width:100%;height:100%;box-shadow:none;border-radius:0}
.saves .pane:nth-child(1){top:16px;transform:scale(.86);opacity:.55}.saves .pane:nth-child(2){top:44px;transform:scale(.93);opacity:.8}.saves .pane:nth-child(3){top:74px}
.saves .pane b{position:absolute;top:10px;right:10px;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent);color:var(--on)}.saves .pane b svg{width:13px;height:13px}
.rs{padding:176px 0 0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;align-items:center}
.rs .big{margin-bottom:28px}
.rs-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}.rs-row small{color:var(--soft);font-size:13px}
.rs-agents{display:flex;flex-wrap:wrap;gap:8px;margin-top:44px}.rs-agents span{padding:6px 12px;border-radius:10px;background:var(--sunk);font-size:13.5px;font-weight:600}
.chat{height:480px;border-radius:24px;background:var(--sunk);padding:28px;display:flex;flex-direction:column;justify-content:center;gap:10px;overflow:hidden}
.chat .you{align-self:flex-end;max-width:78%;padding:12px 16px;border-radius:18px 18px 4px 18px;background:var(--sunk2);font-size:14px}
.chat .bot{display:flex;gap:10px;align-items:flex-start;max-width:92%;font-size:14px;opacity:0;transform:translateY(6px);transition:opacity .4s,transform .4s var(--ease)}
.chat .bot.in{opacity:1;transform:none}
.chat .bot i{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--panel);font-style:normal;font-size:12px}
.chat .bot code{font-size:12.5px}.chat .bot b{font-weight:650}
.chat small{align-self:center;color:var(--faint);font-size:12px;margin-top:6px}
.band{margin-top:176px;padding:144px 0 160px;background:var(--sunk);border-radius:36px}
.proof{max-width:920px;margin:144px auto 0;text-align:center}.band .proof{margin-top:0}
.proof p{font-size:clamp(26px,2.8vw,38px);line-height:1.2;letter-spacing:-.035em;font-weight:650;margin:0}
.proof small{display:block;margin-top:22px;color:var(--soft);font-size:14px}.proof small a{text-decoration:underline;text-underline-offset:2px}
.nums{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:48px}
.nums div{padding:22px;border-radius:20px;background:var(--panel);text-align:left}.nums b{display:block;font-size:34px;letter-spacing:-.04em}.nums span{color:var(--soft);font-size:14px}
.pr{padding:150px 0 0;text-align:center}
.pr-h{font-size:clamp(46px,6.6vw,88px);line-height:1.02;letter-spacing:-.045em;font-weight:700;margin:0}
.pr .sub{margin:24px auto 0}
.pr-bill{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:40px}.pr-bill>span{font-size:14px;font-weight:600;color:var(--ok)}
.plans{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:48px;text-align:left}
.plan{display:flex;flex-direction:column;padding:28px;border-radius:24px;background:var(--sunk)}
.plan.hot{background:var(--panel);box-shadow:inset 0 0 0 1px var(--line),var(--shadow)}
.plan-top h3{display:flex;align-items:center;gap:10px;margin:0;font-size:22px;letter-spacing:-.02em}.plan-top h3 i{font-style:normal;font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;background:var(--accent);color:var(--on)}
.plan-top p{margin:6px 0 0;color:var(--soft);font-size:15px}
.plan-price{display:flex;align-items:flex-end;gap:10px;margin:28px 0 22px}.plan-price b{font-size:46px;line-height:1;letter-spacing:-.04em}
.plan-price span{font-size:14px;color:var(--soft);line-height:1.3}.plan-price small{display:block;font-size:13px;color:var(--faint)}
.plan .btn{width:100%}.plan .btn[disabled]{cursor:default;opacity:.55}.plan .btn.dark[disabled]{opacity:.85}
.plan h4{margin:28px 0 0;font-size:14px;font-weight:600}
.plan ul{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:12px}.plan li{display:flex;align-items:flex-start;gap:10px;font-size:15px;line-height:1.35}
.plan li svg{flex:none;width:18px;height:18px;margin-top:1px;color:var(--ink)}.plan li em{margin-left:auto;font-style:normal;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--sunk2);color:var(--soft);white-space:nowrap}
.plan:not(.hot) li em{background:var(--panel)}
.pr-note{margin:24px 0 0;font-size:14px;color:var(--faint)}
.pr-faq{max-width:820px;padding-top:176px}.pr-faq .big{text-align:center;margin-bottom:48px}
.faq details{border-bottom:1px solid var(--line)}.faq details:first-child{border-top:1px solid var(--line)}
.faq summary{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 0;font-size:18px;font-weight:600;letter-spacing:-.01em;cursor:pointer;list-style:none}.faq summary::-webkit-details-marker{display:none}
.faq .pm{position:relative;flex:none;width:14px;height:14px}.faq .pm::before,.faq .pm::after{content:'';position:absolute;left:0;top:6px;width:14px;height:2px;border-radius:2px;background:currentColor;transition:transform .25s var(--ease)}.faq .pm::after{transform:rotate(90deg)}.faq details[open] .pm::after{transform:none}
.faq p{margin:0;padding:0 0 22px;color:var(--soft);font-size:16px;line-height:1.55}
.pr~.end .ctas{margin-top:40px}
@media (max-width:1023px){.plans{grid-template-columns:1fr;max-width:520px;margin-left:auto;margin-right:auto}}
@media (max-width:640px){.pr{padding-top:110px}.pr-faq{padding-top:120px}}
.pr .sub,.mh .sub,.ms>.sub{font-size:clamp(17px,1.5vw,20px);line-height:1.45;color:var(--soft);max-width:620px}
.pack{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:14px;padding:22px 28px;border-radius:20px;background:var(--sunk);text-align:left}.pack b{display:block;font-size:17px}.pack span{color:var(--soft);font-size:15px}.pack .btn[disabled]{opacity:.55;cursor:default}
.pr-how{padding-top:176px}.pr-how .big{text-align:center;margin-bottom:48px}
.how{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.how>div{padding:28px;border-radius:24px;background:var(--sunk)}
.how i{display:inline-block;font-style:normal;font-size:13px;font-weight:650;padding:4px 10px;border-radius:999px;background:var(--panel)}.how b{display:block;margin-top:22px;font-size:21px;letter-spacing:-.02em}.how p{margin:8px 0 0;color:var(--soft);font-size:15px;line-height:1.5}
.sec .label>span{margin-left:auto}.sec .label .sc{margin-left:4px;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;border:0;background:var(--sunk);color:var(--ink);font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap}.sec .label .sc svg{width:14px;height:14px}.sec .label .sc.on{background:var(--accent);color:var(--on)}.sec .label .sc[disabled]{opacity:.5}
.plan form{margin:0}.pack form{margin:0}
.bill{max-width:760px;margin:0 auto;padding:56px 0 96px}.bill h1{font-size:34px;letter-spacing:-.03em;margin:0 0 28px}
.bill-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.bill-grid>div{padding:20px;border-radius:18px;background:var(--sunk)}.bill-grid span{display:block;color:var(--soft);font-size:13px}.bill-grid b{display:block;margin-top:8px;font-size:24px;letter-spacing:-.02em}.bill-grid small{display:block;margin-top:4px;color:var(--faint);font-size:12.5px}
.bill-acts{display:flex;flex-wrap:wrap;gap:10px;margin:24px 0 16px}.bill-acts form{margin:0}
@media (max-width:640px){.bill-grid{grid-template-columns:1fr}}
.menu .cr span{margin-left:auto;color:var(--soft);font-size:13px}
.mcs{padding-top:176px}
.mc-agents{display:flex;flex-wrap:wrap;gap:36px;margin-top:64px;color:var(--ink)}.mc-agents svg{width:40px;height:40px}
.chat.mc{gap:14px}.mc-call{display:block;font-size:12.5px;color:var(--soft);margin-bottom:3px}.mc-call code{font-size:12.5px;color:var(--ink)}
.mc-shots{display:flex;gap:6px;margin-top:8px}.mc-shots img{width:84px;height:52px;object-fit:cover;object-position:top;border-radius:8px;box-shadow:inset 0 0 0 1px var(--line);background:var(--panel)}
.mh{padding:150px 0 0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;align-items:center}.mh .sub{margin:24px 0 36px}.mh .ctas{justify-content:flex-start}
.mh-note{margin:18px 0 0;color:var(--faint);font-size:14px}
.mt{padding-top:176px}.mt .big{text-align:center;margin-bottom:48px}
.tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.tools>div{position:relative;padding:24px;border-radius:20px;background:var(--sunk)}
.tools code{font-size:15px;font-weight:600}.tools p{margin:10px 0 0;color:var(--soft);font-size:15px;line-height:1.5;padding-right:12px}
.tools em{position:absolute;top:22px;right:22px;font-style:normal;font-size:12px;font-weight:650;padding:3px 9px;border-radius:999px;background:var(--accent);color:var(--on)}.tools em.free{background:var(--panel);color:var(--soft)}
.asks{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;max-width:980px;margin:0 auto}.asks span{padding:14px 20px;border-radius:999px;background:var(--sunk);font-size:16px}
.ms{padding-top:176px;max-width:860px}.ms .big{text-align:center}.ms>.sub{text-align:center;margin:18px auto 48px}
.steps{display:grid;gap:14px}.step{display:flex;gap:18px;padding:28px;border-radius:24px;background:var(--sunk)}.step>i{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--accent);color:var(--on);font-style:normal;font-weight:700;font-size:14px}
.step>div{flex:1;min-width:0}.step b{display:block;font-size:19px;letter-spacing:-.02em;margin-top:4px}.step p{margin:8px 0 16px;color:var(--soft);font-size:15px}.step .ok{color:var(--ok);font-size:14px;font-weight:600}
.ctabs{margin-top:16px}.ctabs .seg{flex-wrap:wrap;background:var(--sunk2)}.ctabs [data-p] p{margin:16px 0 12px}
.cmd.blk{display:flex;width:100%;height:auto;align-items:flex-start;padding:14px 10px 14px 18px;border-radius:16px;background:var(--panel);text-align:left}.cmd.blk span{white-space:pre-wrap;word-break:break-all;line-height:1.6;flex:1}
.ms-off{display:flex;align-items:center;gap:14px;margin-top:20px}.ms-off span{color:var(--faint);font-size:14px}
.consent ul{list-style:none;padding:0;margin:0 0 24px;display:grid;gap:6px;color:var(--soft);font-size:14px}.consent ul b{color:var(--ink)}
.consent form{display:flex;gap:10px;justify-content:center}.consent .btn{min-width:120px}.consent .hint{margin-top:18px;color:var(--faint);font-size:13px}
@media (max-width:1023px){.how,.tools{grid-template-columns:1fr}.mh{grid-template-columns:1fr}}
@media (max-width:640px){.pr-how,.mt,.ms,.mcs{padding-top:120px}.mh{padding-top:110px}.pack{flex-direction:column;align-items:flex-start}.mc-agents{gap:24px}.mc-agents svg{width:32px;height:32px}}
.end{padding:200px 0;text-align:center}
.end h2{font-size:clamp(46px,6vw,80px);line-height:1;letter-spacing:-.05em;font-weight:700;margin:0}
.end p{color:var(--soft);font-size:18px;margin:28px auto 44px;max-width:560px}
.sheet{position:relative;z-index:1;background:var(--bg);border-radius:0 0 36px 36px}
.bigfoot{position:sticky;bottom:0;z-index:0;margin-top:-36px;background:#000;color:#8d8d89;padding:132px 32px 0;overflow:hidden}
.bigfoot nav{max-width:1200px;margin:0 auto;display:flex;flex-wrap:wrap;gap:12px 32px;font-size:15px}.bigfoot nav a:hover{color:#fff}
.bigfoot nav span{margin-left:auto;color:#5a5a57}
.bigfoot .word{display:block;font-size:clamp(120px,31vw,460px);line-height:.8;font-weight:760;letter-spacing:-.07em;color:#1c1c1b;text-align:center;margin:56px 0 -.08em;user-select:none;transition:color .4s}
.bigfoot:hover .word{color:#262625}
html.js [data-reveal]{opacity:0;transform:translateY(18px);transition:opacity .7s var(--ease),transform .7s var(--ease)}
html.js [data-reveal].in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.app-body,.ticker-track{animation:none}html.js [data-reveal]{opacity:1;transform:none;transition:none}}

/* small footer */
.foot{max-width:1728px;margin:0 auto;padding:28px 32px 40px;display:flex;flex-wrap:wrap;gap:12px 24px;font-size:13.5px;color:var(--soft);border-top:1px solid var(--line)}
.foot a:hover{color:var(--ink)}.foot span{margin-left:auto}

/* one rebuild */
.ap{padding:32px 0 0}
.ap .mark{width:88px;height:88px;border-radius:24px;font-size:38px}
.ap h1{font-size:clamp(30px,3.4vw,44px);line-height:1.08;letter-spacing:-.04em;margin:24px 0 22px;max-width:900px}
.ap h1 span{color:var(--soft)}
.ap-meta{display:flex;flex-wrap:wrap;gap:12px 44px;margin:0 0 26px}
.ap-meta dt{font-size:13px;color:var(--soft);margin-bottom:2px}.ap-meta dd{margin:0;font-weight:600;font-size:15px}.ap-meta dd a{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line)}
.ap-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ap-acts .save.text.on{background:var(--accent)}
.more-menu{position:relative}.more-menu[open]{z-index:21}.more-menu summary{list-style:none;display:grid;place-items:center;width:44px;height:44px;border-radius:999px;box-shadow:inset 0 0 0 1px var(--line);cursor:pointer}.more-menu summary::-webkit-details-marker{display:none}.more-menu summary:hover{background:var(--hover)}
.more-menu .menu{left:0;right:auto;width:260px}
.ap-bar{position:sticky;top:72px;z-index:20;display:flex;align-items:center;gap:22px;min-height:64px;margin:36px -32px 22px;padding:8px 32px;background:color-mix(in srgb,var(--bg) 92%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.tabs{display:flex;gap:22px}
.tabs button{position:relative;background:none;border:0;padding:10px 0;font-size:15px;font-weight:560;color:var(--soft);cursor:pointer;transition:color .15s}
.tabs button:hover,.tabs button.on{color:var(--ink)}.tabs button.on::after{content:"";position:absolute;left:0;right:0;bottom:2px;height:2px;border-radius:2px;background:var(--ink)}
.pick{position:relative}.pick summary{list-style:none;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;box-shadow:inset 0 0 0 1px var(--line);font-size:14px;font-weight:600;cursor:pointer}.pick summary::-webkit-details-marker{display:none}.pick summary:hover{background:var(--hover)}.pick summary svg{width:14px;height:14px}
.pick .menu{left:0;right:auto;max-height:340px;overflow:auto}.pick .menu button span,.pick .menu a span{margin-left:auto;color:var(--soft)}.pick .menu .on{font-weight:650}
.ap-count{margin-left:auto;text-align:right;font-size:12.5px;color:var(--soft);line-height:1.3}.ap-count b{display:block;color:var(--ink);font-weight:600}
.secs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
@media (min-width:1600px){.secs{grid-template-columns:repeat(3,minmax(0,1fr))}}
.sec{position:relative;cursor:pointer}
.sec .shot{position:relative;display:block;width:100%;aspect-ratio:16/10;border:0;padding:0;border-radius:18px;overflow:hidden;background:var(--sunk);cursor:pointer}
.sec .shot img{display:block;width:100%;height:100%;object-fit:cover;object-position:top;transition:transform .5s var(--ease)}
.sec .shot::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.1);opacity:0;transition:opacity .15s}
.sec:hover .shot::after{opacity:1}
.sec .badge{transition:opacity .15s}.sec:hover .badge{opacity:0}
.sec .label{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:12px 4px 0}
.sec .label b{font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sec .label span{color:var(--soft);font-size:13px;white-space:nowrap}
.sec .lockb{position:absolute;bottom:12px;left:12px;z-index:2;display:inline-flex;gap:6px;align-items:center;padding:5px 10px;border-radius:999px;background:color-mix(in srgb,var(--panel) 92%,transparent);font-size:12.5px;font-weight:600}
.sec[hidden]{display:none!important}
.label select{margin-top:8px;font:inherit;font-size:13px;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:inherit}
.kinds{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 18px}
.kinds select{font:inherit;font-size:14px;padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:inherit}
.devices{display:inline-flex;background:var(--sunk);border-radius:999px;padding:4px;margin-bottom:16px}
.devices button{border:0;background:none;font-size:14px;font-weight:600;color:var(--soft);padding:6px 14px;border-radius:999px;cursor:pointer;transition:color .2s,background .2s}
.devices button.on{background:var(--panel);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.stage{border-radius:20px;overflow:hidden;background:var(--sunk);margin-bottom:10px}.stage img{display:block;width:100%}
.stage-live{display:flex;justify-content:center;align-items:flex-start;padding:28px;border-radius:24px;background:var(--sunk);margin-bottom:10px;overflow:hidden}
.stage-live iframe,.window iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0;background:#fff}
.stage-live iframe{transition:opacity .14s}.stage-live.swapping iframe{opacity:0}
.dev{--bz:#0e0e0e;position:relative;flex:none;display:flex;flex-direction:column;background:var(--panel);border-radius:14px;box-shadow:0 0 0 1px var(--line),0 24px 60px -20px rgba(0,0,0,.25);transition:padding .38s var(--ease),border-radius .38s var(--ease),background .38s var(--ease)}
.dev-view{position:relative;overflow:hidden;background:#fff;border-radius:0 0 13px 13px;transition:width .38s var(--ease),height .38s var(--ease),border-radius .38s var(--ease)}
.dev-bar{display:flex;align-items:center;gap:7px;height:40px;padding:0 14px;border-bottom:1px solid var(--line)}
.dev-bar>i{width:11px;height:11px;border-radius:50%;background:var(--sunk2)}.dev-bar>i:nth-child(1){background:#ff5f57}.dev-bar>i:nth-child(2){background:#febc2e}.dev-bar>i:nth-child(3){background:#28c840}
.dev-url{display:flex;align-items:center;justify-content:center;gap:6px;width:min(420px,50%);height:26px;margin:0 auto;padding:0 12px;border-radius:8px;background:var(--sunk);font-size:12.5px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;translate:-26px 0}.dev-url svg{width:12px;height:12px;flex:none}
.dev-status{display:none;position:relative;align-items:center;justify-content:space-between;height:34px;padding:0 22px 0 26px;background:var(--bz);color:#fff;font-size:13px;border-radius:30px 30px 0 0}
.dev-island{position:absolute;left:50%;top:8px;width:84px;height:22px;margin-left:-42px;border-radius:999px;background:var(--bz)}
.dev-sig{display:flex;align-items:flex-end;gap:2px;height:10px}.dev-sig i{width:3px;border-radius:1px;background:#fff}.dev-sig i:nth-child(1){height:4px}.dev-sig i:nth-child(2){height:6px}.dev-sig i:nth-child(3){height:8px}.dev-sig i:nth-child(4){height:10px}
.dev[data-kind=tablet],.dev[data-kind=phone]{background:var(--bz);box-shadow:0 0 0 1px rgba(255,255,255,.08),0 0 0 2px #2a2a2a,0 30px 70px -24px rgba(0,0,0,.45)}
.dev[data-kind=tablet]{padding:16px;border-radius:34px}.dev[data-kind=tablet] .dev-view{border-radius:18px}
.dev[data-kind=tablet]::before{content:"";position:absolute;left:50%;top:5px;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:#2b2b2b}
.dev[data-kind=phone]{padding:11px;border-radius:50px}.dev[data-kind=phone] .dev-view{border-radius:0 0 39px 39px}
.dev[data-kind=phone] .dev-status{display:flex;border-radius:39px 39px 0 0}
.dev[data-kind=tablet] .dev-bar,.dev[data-kind=phone] .dev-bar{display:none}
@media (max-width:719px){.stage-live{padding:14px}.dev-url{translate:none}}
@media (prefers-reduced-motion:reduce){.dev,.dev-view{transition:none}}
.window{position:relative;border-radius:14px;overflow:hidden;background:var(--sunk);margin:0 auto}
.window img{display:block;width:100%}.window iframe{transition:opacity .4s}
.window.locked img{filter:blur(14px);transform:scale(1.04)}
.gate{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;background:rgba(0,0,0,.12)}
.gate div{background:var(--panel);border-radius:20px;padding:22px 24px;max-width:360px;box-shadow:var(--shadow)}
.gate p{margin:0 0 14px;font-size:15px}
.vw{position:fixed;inset:0;z-index:70}.vw[hidden]{display:none!important}
.vw-back{position:absolute;inset:0;background:rgba(10,10,10,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:fade .15s ease-out}
.vw-panel{position:absolute;inset:24px 88px;display:flex;flex-direction:column;animation:rise .2s var(--ease)}
.vw-top{display:flex;align-items:center;gap:16px;color:#fff;padding:0 0 16px}
.vw-top div:first-child{min-width:0}.vw-top b{display:block;font-size:17px}.vw-top span{font-size:13px;color:#a9a9a6}
.vw-acts{display:flex;gap:8px;align-items:center;margin-left:auto}.vw-acts .ib{color:#fff;background:rgba(255,255,255,.1)}.vw-acts .ib:hover{background:rgba(255,255,255,.18)}
.vw-stage{flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:center;overflow:auto;border-radius:18px}
.vw-stage .window{width:100%;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.vw-mode{background:rgba(255,255,255,.1)}.vw-mode button{color:#bdbdb9}.vw-mode .on{color:#111}.vw-mode .seg-pill{background:#fff}.vw-mode[hidden]{display:none}
.vw-code{width:100%;max-width:1100px;height:100%;display:flex;flex-direction:column;border-radius:18px;overflow:hidden;background:#0e0e0e;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.vw-code-bar{display:flex;align-items:center;gap:8px;padding:10px 12px 10px 18px;border-bottom:1px solid #222;color:#a9a9a6;font-size:13px}.vw-code-bar span{margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vw-code-bar .btn{background:rgba(255,255,255,.1);color:#fff}.vw-code-bar .btn:hover{background:rgba(255,255,255,.18)}
.vw-code .source{flex:1;min-height:0;border-radius:0;white-space:pre-wrap;word-break:break-word}
.vw-gate{width:100%;max-width:560px;margin:auto;padding:40px;border-radius:24px;background:var(--panel);color:var(--ink);text-align:center}.vw-gate h3{margin:0 0 10px;font-size:24px;letter-spacing:-.02em}.vw-gate p{margin:0 0 22px;color:var(--soft);line-height:1.5}.vw-gate .hint{margin:14px 0 0;font-size:13px}
.vw-stage:has(.vw-gate){align-items:center}
.vw-nav{position:fixed;top:50%;width:48px;height:48px;margin-top:-24px;border-radius:50%;border:0;display:grid;place-items:center;background:rgba(255,255,255,.12);color:#fff;cursor:pointer;transition:background .15s}
.vw-nav:hover{background:rgba(255,255,255,.22)}.vw-nav svg{width:20px;height:20px}.vw-nav.prev{left:24px}.vw-nav.next{right:24px}.vw-nav[disabled]{opacity:.3;cursor:default}
.code{display:grid;grid-template-columns:280px minmax(0,1fr);border-radius:20px;overflow:hidden;height:72vh;background:var(--sunk)}
.files{overflow:auto;padding:10px;display:flex;flex-direction:column}
.files button{flex:none;text-align:left;background:none;border:0;font:12.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--soft);padding:6px 10px;border-radius:8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.files button:hover{background:var(--hover);color:var(--ink)}.files button.on{background:var(--accent);color:var(--on)}
.source{margin:0;overflow:auto;padding:18px 20px;font:12.5px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;background:#0e0e0e;color:#e8e8e6;white-space:pre;tab-size:2}
.codegate{display:grid;place-items:center;text-align:center;border-radius:20px;padding:72px 24px;background:var(--sunk)}
.codegate p{color:var(--soft);margin:0 0 20px;max-width:440px}
.more{margin-top:80px}.more h2{margin-bottom:20px}

/* sign in */
@keyframes wall{to{transform:translateX(-50%)}}
.login{min-height:calc(100vh - 220px);display:grid;place-items:center}
.login form{width:100%;max-width:380px;text-align:center}
.login h1{font-size:30px;margin:16px 0 6px}.login p{color:var(--soft);margin:0 0 24px;font-size:15px}
.login label{display:block;text-align:left;font-size:13px;font-weight:600;margin-bottom:6px}
.login input{width:100%;height:48px;padding:0 16px;border-radius:14px;border:0;background:var(--sunk);color:inherit;font:inherit;outline:none}
.login input:focus{box-shadow:inset 0 0 0 2px var(--ink)}
.login button{width:100%;margin-top:16px}.login .back{display:block;margin-top:18px;font-size:14px;color:var(--soft)}.login .err{color:var(--bad);font-size:14px}
.signin{min-height:calc(100vh - 220px);display:grid;place-items:center;padding:40px 0}
.signin .box{width:100%;max-width:440px;text-align:center}.signin .box>svg{width:52px;height:52px}.signin h1{font-size:32px;margin:18px 0 10px}

/* admin */
.signout{margin:0}.signout button{background:none;border:0;color:var(--soft);font-size:15px;font-weight:560;cursor:pointer;padding:0}
.counts{display:flex;gap:8px;margin:0 0 32px;flex-wrap:wrap}.counts a{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;background:var(--sunk);font-size:14px;font-weight:560}.counts b{margin-left:2px}
.queue{display:grid;gap:12px;margin-bottom:48px}
.item{display:grid;grid-template-columns:220px minmax(0,1fr) auto;gap:20px;align-items:start;background:var(--sunk);border-radius:20px;padding:14px}
.item .cover{display:block;aspect-ratio:16/10;border-radius:12px;overflow:hidden;background:var(--sunk2)}.item .cover img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.item h3{margin:2px 0 4px;font-size:17px;letter-spacing:-.01em}.item .sub{color:var(--soft);font-size:13px;margin:0 0 10px}
.item .strip{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}.item .strip img{height:54px;border-radius:6px}
.item .acts{display:flex;flex-direction:column;gap:8px;min-width:130px}.item .acts form{margin:0}.item .acts .btn{width:100%}
.queue .empty{padding:20px 22px;text-align:left;margin:0}
.pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:600;background:var(--panel)}
.pill.reported,.pill.rejected{background:#fde2e1;color:#8f1d19}.pill.pending{background:#fff4d6;color:#7a5600}.pill.approved{background:#dcf5e3;color:#14612f}
.reviewbar{position:sticky;top:84px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:10px;background:var(--panel);border-radius:18px;padding:10px 12px;margin:16px 0 8px;box-shadow:var(--shadow)}
.reviewbar form{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 0 auto}
.report{background:var(--sunk);border-radius:18px;padding:16px 18px;display:flex;gap:16px;align-items:flex-start;justify-content:space-between}
.report p{margin:6px 0 0;white-space:pre-wrap}

/* responsive */
@media (max-width:1023px){.lib-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rs{grid-template-columns:1fr}.app-cols{grid-template-columns:repeat(2,1fr)}.app-cols div:nth-child(n+3){display:none}}
@media (max-width:899px){.hd-nav{display:none}.dx-top{grid-template-columns:1fr 1fr}.dx-top .dx-col:nth-child(2n){display:none}.vw-panel{inset:16px 16px 76px}.vw-nav{top:auto;bottom:16px;margin:0}.vw-nav.prev{left:calc(50% - 56px)}.vw-nav.next{right:calc(50% - 56px)}}
@media (max-width:719px){
.wrap,.hd-in,main.page,main.app{padding-left:16px;padding-right:16px}
.hd-in{gap:12px;height:64px}.hd-search{display:none}.hd-right{margin-left:auto!important;gap:4px}.ib.q{display:grid}.hd-link.opt,.hd-sep,.hd-icon{display:none}
.dx-bar,.ap-bar{top:64px;margin-left:-16px;margin-right:-16px;padding:10px 16px;gap:14px;flex-wrap:wrap}.dx-bar .vr,.dx-count{display:none}
.dx-top{grid-template-columns:1fr;gap:28px;padding:16px 0 40px}.dx-top .dx-col:nth-child(n+2){display:none}.dx-top .dx-col:nth-child(3){display:block}
.hero{padding-top:88px}.demo{padding:14px 14px 0;margin-top:56px;border-radius:24px}.demo-app{height:440px}.app-hd nav,.app-q,.app-bar span{display:none}.app-grid{grid-template-columns:1fr 1fr}.app-cols{display:none}
.lib-grid,.nums{grid-template-columns:1fr}.pb,.lib,.rs{padding-top:120px}.band{margin-top:120px;padding:96px 0;border-radius:24px}.end{padding:128px 0}
.ticker a{width:220px}.chat{height:auto;min-height:420px;padding:20px}
.secs{grid-template-columns:1fr}.ap-count{display:none}.code{grid-template-columns:1fr;height:auto}.files{max-height:200px}.source{height:60vh}
.item{grid-template-columns:1fr}.item .acts{flex-direction:row;flex-wrap:wrap}
.bigfoot{padding-top:100px}.bigfoot nav span{margin-left:0;width:100%}
.totop{right:16px;bottom:16px}
.sd-panel{margin-top:16px;max-height:calc(100vh - 32px)}
}
`;

// Every interaction that is more than a link. Each part looks for its own elements and does nothing without them.
export const JS = `<script>
(() => {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  document.documentElement.classList.add('js');

  const hd = $('.hd'), totop = $('.totop');
  const onScroll = () => {
    if (hd) hd.classList.toggle('scrolled', scrollY > 8);
    if (totop) totop.classList.toggle('show', scrollY > 900);
  };
  addEventListener('scroll', onScroll, { passive: true });
  const burger = $('.hd-burger'), mnav = $('#mnav');
  if (burger && mnav) {
    const setMenu = (open) => {
      mnav.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
      document.documentElement.classList.toggle('menu-open', open);
    };
    burger.addEventListener('click', () => setMenu(mnav.hidden));
    mnav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !mnav.hidden) setMenu(false); });
    matchMedia('(min-width:900px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  onScroll();
  if (totop) totop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  // segmented controls: a pill slides under the chosen option
  const segs = (root) => $$('.seg', root).forEach((seg) => {
    let pill = $('.seg-pill', seg);
    if (!pill) { pill = document.createElement('i'); pill.className = 'seg-pill'; seg.appendChild(pill); }
    const place = (instant) => {
      const on = $('.on', seg) || seg.firstElementChild;
      if (instant) pill.style.transition = 'none';
      pill.style.width = on.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + on.offsetLeft + 'px)';
      if (instant) { pill.offsetWidth; pill.style.transition = ''; }
    };
    seg.classList.add('ready');
    place(true);
    seg._place = place;
    addEventListener('resize', () => place(true));
    if (document.fonts) document.fonts.ready.then(() => place(true));
  });
  segs();

  // pricing: yearly or monthly prices
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bill]');
    if (!b) return;
    const k = b.dataset.bill;
    $$('[data-bill]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const seg = b.closest('.seg'); if (seg && seg._place) seg._place();
    $$('[data-yearly]').forEach((el) => { el.textContent = el.dataset[k]; });
    $$('[data-period]').forEach((el) => { el.value = k; });
  });

  // copy buttons
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch { return; }
    b.classList.add('copied');
    setTimeout(() => b.classList.remove('copied'), 1600);
  });

  // menus built on <details>: close on outside click and Escape
  document.addEventListener('click', (e) => $$('details.me[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }));

  // carousels on site cards
  const carousels = (root) => $$('.sc', root).forEach((card) => {
    if (card._ready) return;
    card._ready = true;
    const track = $('.sc-track', card), slides = $$('.sc-slide', card), dots = $$('.sc-dots i', card);
    const prev = $('.sc-arrow.prev', card), next = $('.sc-arrow.next', card);
    if (!track || slides.length < 2) return;
    const at = () => Math.round(track.scrollLeft / track.clientWidth);
    const paint = () => {
      const k = at();
      dots.forEach((d, j) => d.classList.toggle('on', j === k));
      prev.disabled = k === 0;
      next.disabled = k === slides.length - 1;
    };
    const go = (k, e) => { e.preventDefault(); e.stopPropagation(); track.scrollTo({ left: k * track.clientWidth, behavior: 'smooth' }); };
    prev.addEventListener('click', (e) => go(at() - 1, e));
    next.addEventListener('click', (e) => go(at() + 1, e));
    let t = 0;
    track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(paint, 60); }, { passive: true });
    paint();
  });
  carousels();

  // the library: filters, sorts and "Load more" swap the results in place
  const lib = $('#library');
  if (lib) {
    let current = lib;
    const wire = (root) => root.addEventListener('click', async (e) => {
      const a = e.target.closest('a[data-nav], a[data-more]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (a.hasAttribute('data-more')) {
        a.textContent = 'Loading…';
        await loadInto(current, a.href, true);
        return;
      }
      history.pushState({}, '', a.href);
      await swap(a.href);
    });
    const loadInto = async (root, href, more) => {
      root.classList.add('loading');
      try {
        const r = await fetch(href, { headers: { accept: 'text/html' } });
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const fresh = $('#library', doc);
        if (!fresh) { location.href = href; return; }
        if (more) {
          $('#results', root).append(...$('#results', fresh).children);
          const pager = $('.pager', root), nextPager = $('.pager', fresh);
          if (pager) pager.replaceWith(nextPager || document.createTextNode(''));
          carousels(root);
        } else {
          root.replaceWith(fresh);
          document.title = doc.title;
          current = fresh;
          wire(fresh);
          segs(fresh);
          carousels(fresh);
          const q = new URL(href).searchParams.get('q') || '';
          $$('input[name=q]').forEach((i) => (i.value = q));
          const bar = $('.dx-bar', fresh);
          if (bar && bar.getBoundingClientRect().top < 0) scrollTo({ top: scrollY + fresh.getBoundingClientRect().top - 72 });
        }
      } catch { location.href = href; } finally { root.classList.remove('loading'); }
    };
    const swap = (href) => loadInto(current, href, false);
    wire(lib);
    addEventListener('popstate', () => swap(location.href));
  }

  // search dialog
  const sd = $('.sd');
  if (sd) {
    const input = $('input', sd), body = $('.sd-body', sd);
    let index = null, opener = null;
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    const view = () => (new URLSearchParams(location.search).get('view') === 'sections' && location.pathname === '/discover' ? 'sections' : 'sites');
    const render = () => {
      const q = input.value.trim(), w = q.toLowerCase();
      if (!index) { body.innerHTML = '<p class="sd-none">Loading…</p>'; return; }
      const kinds = index.kinds.filter((k) => !w || k[1].toLowerCase().includes(w) || k[0].includes(w));
      const sites = index.sites.filter((s) => !w || (s[1] + ' ' + s[2] + ' ' + (s[5] || '')).toLowerCase().includes(w)).slice(0, w ? 8 : 6);
      let html = '';
      if (q) html += '<div class="sd-h">Search</div><a class="sd-row" role="option" href="/discover?' + (view() === 'sections' ? 'view=sections&' : '') + 'q=' + encodeURIComponent(q) + '"><i class="ico">' + ICON + '</i><div><b>“' + esc(q) + '”</b><span>Every site and section that mentions it</span></div></a>';
      if (kinds.length) html += '<div class="sd-h">Section types</div><div class="sd-chips">' + kinds.map((k) => '<a role="option" href="/discover?view=sections&type=' + k[0] + '">' + esc(k[1]) + '<span>' + k[2] + '</span></a>').join('') + '</div>';
      if (sites.length) html += '<div class="sd-h">' + (q ? 'Sites' : 'Recent sites') + '</div>' + sites.map((s) => '<a class="sd-row" role="option" href="/s/' + s[0] + '"><img src="' + s[3] + '" alt="" loading="lazy"><div><b>' + esc(s[1]) + '</b><span>' + esc(s[2] || s[4] + ' sections') + '</span></div></a>').join('');
      body.innerHTML = html || '<p class="sd-none">Nothing yet.</p>';
      const first = $('[role=option]', body);
      if (first) first.setAttribute('aria-selected', 'true');
    };
    const open = (from) => {
      opener = from || document.activeElement;
      sd.hidden = false;
      document.body.classList.add('locked');
      if (from && from.value) input.value = from.value;
      input.focus();
      input.select();
      render();
      if (!index) fetch('/api/index').then((r) => r.json()).then((d) => { index = d; render(); }).catch(() => { index = { kinds: [], sites: [] }; render(); });
    };
    const close = () => {
      sd.hidden = true;
      document.body.classList.remove('locked');
      if (opener && opener.blur) opener.blur();
    };
    $$('[data-search]').forEach((el) => {
      el.addEventListener('focus', () => open(el));
      el.addEventListener('click', (e) => { e.preventDefault(); open(el.tagName === 'INPUT' ? el : null); });
    });
    $('.sd-back', sd).addEventListener('click', close);
    input.addEventListener('input', render);
    sd.addEventListener('keydown', (e) => {
      const opts = $$('[role=option]', body), i = opts.findIndex((o) => o.getAttribute('aria-selected') === 'true');
      const mark = (k) => { opts.forEach((o, j) => o.setAttribute('aria-selected', String(j === k))); if (opts[k]) opts[k].scrollIntoView({ block: 'nearest' }); };
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown' && opts.length) { e.preventDefault(); mark((i + 1) % opts.length); }
      else if (e.key === 'ArrowUp' && opts.length) { e.preventDefault(); mark((i - 1 + opts.length) % opts.length); }
      else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); location.href = opts[i].href; }
    });
    body.addEventListener('pointermove', (e) => {
      const o = e.target.closest('[role=option]');
      if (o) $$('[role=option]', body).forEach((x) => x.setAttribute('aria-selected', String(x === o)));
    });
    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (sd.hidden && ((e.key === '/' && !typing) || (e.key === 'k' && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); open(null); }
    });
  }

  // home: reveal on scroll
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seen = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  $$('[data-reveal]').forEach((el) => (seen ? seen.observe(el) : el.classList.add('in')));
  const whileSeen = (el, start, stop) => {
    if (!('IntersectionObserver' in window)) return start();
    new IntersectionObserver((es) => es.forEach((en) => (en.isIntersecting ? start() : stop()))).observe(el);
  };

  // home: the headline's tiles turn over as Mobbin's do: each shuffles its logos, a random tile (never the same twice running)
  // pops the next one in every 2s from 2.5s on, hovering a tile holds the turn and clicking one turns it at once
  const tiles = $$('.ic').map((btn) => {
    const layers = [...btn.children];
    for (let i = layers.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [layers[i], layers[j]] = [layers[j], layers[i]]; }
    layers.forEach((l) => btn.appendChild(l));
    if (layers[0]) layers[0].classList.add('on');
    return { btn, step: 0 };
  });
  if (tiles.length) {
    const show = (el, on) => {
      if (el.animate && !reduce) {
        if (on) {
          el.animate([{ transform: 'scale(.72)' }, { transform: 'scale(1.02)', offset: .45 }, { transform: 'scale(.995)', offset: .68 }, { transform: 'scale(1.001)', offset: .85 }, { transform: 'scale(1)' }], { duration: 440, easing: 'ease-out' });
          el.animate([{ opacity: 0, filter: 'blur(7px)' }, { opacity: 1, filter: 'blur(0px)' }], { duration: 198, easing: 'ease-out' });
        } else el.animate([{ opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }, { opacity: 0, transform: 'scale(.78)', filter: 'blur(7px)' }], { duration: 240, easing: 'ease-out' });
      }
      el.classList.toggle('on', on);
    };
    let last = -1;
    const turn = (i) => {
      const t = tiles[i], layers = [...t.btn.children];
      last = i;
      if (layers.length < 2) return;
      const k = Math.max(0, layers.findIndex((l) => l.classList.contains('on')));
      show(layers[k], false);
      show(layers[(k + 1) % layers.length], true);
    };
    tiles.forEach((t, i) => t.btn.addEventListener('click', () => turn(i)));
    const many = tiles.map((_, i) => i).filter((i) => tiles[i].btn.children.length > 1);
    if (many.length && !reduce) {
      let timer, due, left = 2540, held = false;
      const plan = (ms) => { due = performance.now() + ms; timer = setTimeout(tick, ms); };
      const tick = () => {
        const pool = many.length > 1 ? many.filter((i) => i !== last) : many;
        turn(pool[Math.floor(Math.random() * pool.length)]);
        plan(440 + 1600);
      };
      plan(left);
      tiles.forEach((t) => {
        t.btn.addEventListener('mouseenter', () => { if (held) return; held = true; clearTimeout(timer); left = Math.max(0, due - performance.now()); });
        t.btn.addEventListener('mouseleave', () => { if (!held) return; held = false; plan(left); });
      });
    }
  }

  // home: the app picture scrolls as far as its content goes
  const app = $('.demo-app');
  if (app) {
    const body = $('.app-body', app);
    const fit = () => body.style.setProperty('--dy', Math.max(0, body.scrollHeight - (app.clientHeight - 60)) + 'px');
    fit();
    addEventListener('resize', fit);
    addEventListener('load', fit);
  }

  // home: a search types itself, and the row below shows what it finds
  const tw = $('.tw');
  if (tw) {
    const sets = JSON.parse(tw.dataset.sets || '[]');
    const text = $('.tw-text', tw), track = $('.ticker-track');
    const cards = (set) => { const one = set.shots.map((x) => '<a href="/s/' + x.id + '#section-' + x.i + '" tabindex="-1"><img src="' + x.src + '" alt="" loading="lazy"></a>').join(''); return one + one; };
    let k = 0, timer = 0, on = false;
    const wait = (ms) => new Promise((r) => (timer = setTimeout(r, ms)));
    const run = async () => {
      while (on && sets.length) {
        const set = sets[k % sets.length];
        for (let i = text.textContent.length; i >= 0; i--) { text.textContent = text.textContent.slice(0, i); await wait(28); }
        track.classList.add('swap');
        for (let i = 1; i <= set.query.length; i++) { text.textContent = set.query.slice(0, i); await wait(70); }
        track.innerHTML = cards(set);
        track.classList.remove('swap');
        await wait(4200);
        k++;
      }
    };
    if (sets.length) {
      text.textContent = sets[0].query;
      track.innerHTML = cards(sets[0]);
      k = 1;
      if (!reduce) whileSeen(tw, () => { if (!on) { on = true; wait(2400).then(run); } }, () => { on = false; clearTimeout(timer); });
    }
  }

  // home: an agent run plays in the chat
  $$('.chat').forEach((chat) => {
    const steps = $$('.bot', chat);
    let timer = 0;
    const play = () => {
      clearTimeout(timer);
      steps.forEach((s) => s.classList.remove('in'));
      steps.forEach((s, i) => setTimeout(() => s.classList.add('in'), 700 + i * 1100));
      timer = setTimeout(play, 700 + steps.length * 1100 + 4000);
    };
    if (reduce) steps.forEach((s) => s.classList.add('in'));
    else whileSeen(chat, play, () => clearTimeout(timer));
  });

  // tabs: buttons with data-t show the pane with the same data-p
  $$('[data-tabs]').forEach((box) => box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    $$('[data-t]', box).forEach((x) => x.classList.toggle('on', x === b));
    $$('[data-p]', box).forEach((p) => { p.hidden = p.dataset.p !== b.dataset.t; });
    const seg = b.closest('.seg'); if (seg && seg._place) seg._place();
  }));
})();
</script>`;
