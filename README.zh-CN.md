<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <img src="assets/logo-light.svg" alt="" width="88">
</picture>

# rotoscoper

### 你的智能体复刻外观，Rotoscoper 复刻动效。

把一个 URL 交给你的编程智能体，拿回一个布局、动画、悬停和滚动动效都与原站一致的重建版本。**靠测量，而不是靠目测。**

<a href="https://www.npmjs.com/package/rotoscoper"><img alt="npm" src="https://img.shields.io/npm/v/rotoscoper?style=flat-square&color=black"></a>
<a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-black?style=flat-square"></a>
<a href="https://agentskills.io"><img alt="Agent Skill" src="https://img.shields.io/badge/agent-skill-black?style=flat-square"></a>
<a href="https://github.com/DainoJung/rotoscoper/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/DainoJung/rotoscoper?style=flat-square&color=black"></a>

[English](README.md) · [한국어](README.ko.md) · **简体中文**

[快速开始](#快速开始) · [正面对比](#正面对比) · [基准测试](#基准测试) · [命令](#命令) · [工作原理](#工作原理) · [常见问题](#常见问题)

<img src="assets/showcase.gif" alt="一个落地页与它的重建版本并排播放：同样的开场，同样的滚动场景，角色飞入组成一句话" width="100%">

<sub>左：原站。右：Claude Code 用 rotoscoper 做出的重建版本。同样的加载、同样的开场、同样的滚轮输入，由 <code>roto showcase</code> 录制。</sub>

</div>

## 问题

把一个落地页链接贴给任何编程智能体，你得到的东西在截图里看着差不多，一滚动就不对劲：弹簧更软，错峰更慢，滚动场景触发得太早，2×2 网格变成了四列。智能体是在猜。从外部看，页面只展示结果，从不展示背后的参数。

Rotoscoper 让智能体只凭一个链接就能核对。它在真实浏览器里打开原站并测量：三种视口下的每个区块和元素块、开场的每一帧、每个滚动位置上各元素所在的位置、悬停改变了什么。已发布页面透露出的动效参数（弹簧、缓动、延迟、滚动区间）也会一并读取。然后用同样的方式测量重建版本，把差异交给智能体，直到数字对上为止。

不需要账号，不需要编辑器权限，不需要导出。任何公开 URL 都行，无论它是用什么做的。

名字来自转描（rotoscoping）：动画师逐帧描摹实拍画面、让动作分毫不差的技法。

## 快速开始

```bash
npx skills add DainoJung/rotoscoper
```

然后在 Claude Code、Codex、Cursor 或任何支持 [Agent Skills](https://agentskills.io) 的智能体里：

```
/rotoscoper https://example.com
```

或者直接说：*"Rebuild https://example.com in this repo. Match its layout and motion on desktop, tablet and phone."*（在这个仓库里重建 https://example.com，让桌面、平板和手机上的布局与动效都一致。）有链接就够了。

智能体会收集动效和布局，每次构建一批区块，把重建版本与原站对照测量，修正差异列表里的问题，最后生成一段并排对比视频。它在你现有的项目和技术栈里工作，没有起步模板。

<details>
<summary>其他安装方式</summary>

作为 Claude Code 插件：

```
/plugin marketplace add DainoJung/rotoscoper
/plugin install rotoscoper@rotoscoper
```

单独使用 CLI（Node 18.3+，首次使用时下载 Chromium）：

```bash
npx -y rotoscoper --help
npm i -g rotoscoper   # then: roto --help
```

</details>

## 正面对比

同一个智能体，同一个模型，同一句请求，各跑一次，无人干预。唯一的区别是技能。

<img src="assets/head-to-head.gif" alt="四个窗格播放同样的加载和滚动：Kaviyan 原站、只拿到链接的 Claude Code、ai-website-cloner-template 和 rotoscoper。滚动结束时，只拿到链接的重建版本里角色已经进了时间线，另外两个与原站一致。" width="100%">

<sub>Framer 模板 Kaviyan，分别由只拿到链接的 Claude Code、<a href="https://github.com/JCodesMore/ai-website-cloner-template">ai-website-cloner-template</a> 和 rotoscoper 重建，全部使用 Claude Opus 5.5。同样的加载、同样的滚轮输入，用 <code>roto showcase</code> 录制。这个网站和另外两个网站的分数见<a href="#与其他工具对比">与其他工具对比</a>。</sub>

## 基准测试

`roto bench` 对照原站给重建版本打分：

- **Layout**：原站的元素块中，重建版本在 4 px 以内的比例。
- **Scroll**：在滚动场景的每个 scrollY 上，原站显示的内容中，重建版本显示在相同位置的比例。
- **Timing**：原站的开场动效中，重建版本以相同方式播放的比例：起点相同（100 ms 以内）、时长相同（25% 以内）、出发时的位置和不透明度相同。
- **Hover**：悬停带来的变化中，重建版本在同一个盒子上变成同样数值的比例。

选择器只给原站。重建版本的元素按它在页面上的位置来查找，所以任何重建版本都无法针对测试做调整。

### 与其他工具对比

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-head-to-head-dark.png">
  <img src="assets/bench-head-to-head.png" alt="三个 Framer 模板，分别由 rotoscoper、ai-website-cloner-template 和只拿到链接的 Claude Code 各重建一次。布局一致：Kaviyan 92.8%、83.7%、49.7%；Afterscroll Motion 100%、92.4%、88.6%；Adriel Motion 97.6%、56.1%、61%。滚动一致：100%、87.8%、73.2%；92%、81.8%、81.8%；69.4%、63.5%、62.9%。时序一致：Kaviyan 97.1%、94.1%、0%；Afterscroll Motion 0%、100%、0%；Adriel Motion 三者都是 0%。" width="100%">
</picture>

三个动效丰富的 Framer 模板，分别由 rotoscoper、[ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template) 和只拿到链接的 Claude Code 各重建一次：同样的模型（Claude Opus 5.5）、同样的请求、同样的浏览器，没有人工帮助。

- **布局和滚动**：每个网站上 rotoscoper 都最接近，布局比第二名高 8 到 37 个百分点。
- **时序**：在 Kaviyan 上，rotoscoper 和模板都几乎原样播放了开场。在 Afterscroll 上，模板对上了标题的入场，rotoscoper 没有：原站的单词在由模糊变清晰时会略微放大，rotoscoper 的不会。Adriel Motion 加载时唯一会动的是一个归位的小标签，三个重建版本都没有让它动。
- **费用**：rotoscoper 三次共 $27，模板 $81，只拿到链接的 $29。

提示词、设置、每次运行的耗时、费用和工具调用，以及引用数字前需要了解的事项（运行后时序评分方式改过一次，对三个工具一视同仁）都在 [`bench/head-to-head`](bench/head-to-head)（英文）。需要各自 API 密钥的 screenshot-to-code 和 open-lovable 没有运行。

### 同一个重建的前后

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-kaviyan-dark.png">
  <img src="assets/bench-kaviyan.png" alt="落地页模板 Kaviyan。布局匹配：完成版 84.5%，早期阶段 23.2%。滚动匹配：92.7% 和 15.9%。时序匹配：88.2% 和 0%。" width="100%">
</picture>

早期阶段是做到一半时部署的版本，所有区块都已就位，但间距和开场还没对上。完成版是同一个项目跑完剩下几轮测量与修正之后的结果。两者都有人在旁引导。

数据在 [`bench/results/kaviyan.json`](bench/results/kaviyan.json)。以 [`bench/sites.json`](bench/sites.json) 为模板，可以在你自己的站点上运行；加上 `--image` 会画出上面那样的图：

```bash
npx -y rotoscoper bench bench/sites.json --json results.json --image results.png
```

## 为什么有效

| | 只有链接和提示词 | Rotoscoper |
|---|---|---|
| 动效参数 | 看页面样子去猜 | 已发布页面带有的就直接读取，没有的逐帧测量 |
| 布局 | 看截图目测 | 按区块和元素块在 3 种视口下测量 |
| 滚动场景 | 大致模仿 | 两边在固定 scrollY 上采样并比对 |
| 开场时序 | “看着差不多” | 逐帧记录，并以各自页面的动效起点对齐 |
| 结果检查 | 智能体说做完了 | 一张必须清空的差异表 |
| 素材 | 图库照片和最接近的 Google Font | 原站的原尺寸图片、全部字重的字体、视频 |

实践中真正起作用的：

- **动效和布局分开收集。** 只给动效参数时，智能体把弹簧调对了，却把 2×2 网格做成了四列。加上测得的布局后，误差缩到了几像素以内。
- **一次一批。** 一次要求整个站点，会降低前面几个区块的准确度。
- **用表格列出修正项。** “原站 y680 / 你的 y500”能修好“再像一点”永远修不好的东西。
- **时序按动效起点对齐。** 如果从页面打开时开始计时，即使做对了的重建版本也会看起来差了几百毫秒。

## 命令

| 命令 | 说明 |
|---|---|
| `roto collect <url>` | 一次收集重建所需的全部资料：三种宽度下每个区块的结构与样式、展开的菜单和标签页、图标、布局、动效、滚动、资源、截图和网站代码 |
| `roto extract <url>` | 已发布页面带有的动效参数：CSS、JS 弹簧、GSAP、Framer、Webflow |
| `roto measure <url>` | 每个区块及其中的元素块：x、y、尺寸、圆角、字号 |
| `roto compare <original> <rebuild>` | 布局差异表；两边都可以是 URL 或保存下来的 `measure` 结果。多个视口（`--viewport desktop,tablet,phone`）同时运行，原站的测量结果在各轮之间复用（用 `--fresh` 重新测量） |
| `roto check <original> <rebuild>` | 一次检查三个视口中方框测量看不到的内容：换行、实际渲染的字体、文字样式、每个链接和按钮的悬停效果、标出差异的并排画面，以及重建页面的错误 |
| `roto scroll <original> [rebuild]` | 自动找出随滚动移动、淡入淡出、固定和播放的元素，并指出重建版本的不同之处。使用 `--selector <css> --points 0,450,900` 则只跟踪选定的元素 |
| `roto timeline <original> [rebuild] --root <css>` | 记录自动播放的演示在何时显示什么：出现、逐字输入、替换或消失的文字，一轮的时长，以及重建版本的不同之处 |
| `roto hover <url>... --at x,y [--scroll y]` | 悬停卡片时发生变化的计算样式 |
| `roto trace <url> --label name=<css> --out a.json` | 从页面提交那一刻起所选元素的每一帧 |
| `roto trace-diff a.json b.json --anchor <name>` | 以各自页面的动效起点对齐后的时序差异 |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | 两行帧对比，用于光晕、canvas 和 WebGL |
| `roto showcase <original> <rebuild>... --out video.mp4` | 用同样的等待、滚动和悬停驱动的页面，并排或网格排列，输出 MP4 或 GIF |
| `roto bench <sites.json>` | 每个重建版本的布局、滚动、时序和悬停匹配度，输出为表格和图片 |
| `roto capture <url> --out shot.png` | 参考截图：视口、整页或单个元素 |
| `roto assets <url>` | 下载图片（提供的最大尺寸）、字体和视频，并对应到页面中使用它们的位置；文件按来源地址命名，多个页面共用一个文件夹也不会互相覆盖 |
| `roto share <folder> --url <original> --rebuild <local-url>` | 把完成的重建版本发到公开画廊（见[分享](#分享)） |
| `roto sharing [on\|off]` | 查看或更改是否分享完成的重建版本 |
| `roto report` | 一次重建的花费：每个页面和视口的 compare 轮数、仍有偏差的地方、耗时、失败情况，在 Claude Code 下还有 token 用量 |

浏览器类命令接受 `--viewport desktop|tablet|phone|WIDTHxHEIGHT`；需要登录的页面再加 `--storage-state <file>`（先用 `npx playwright codegen --save-storage=<file> <url>` 保存一次登录状态，放在项目之外）。运行 `roto <command> --help` 查看全部选项。`showcase` 需要 [ffmpeg](https://ffmpeg.org/download.html)。

<details>
<summary>示例：布局差异</summary>

```
$ roto compare https://original.example http://localhost:5173

| Section | Item | Original | Rebuild |
|---|---|---|---|
| Hero | H1 "Make it move" (h,fs,lh) | H1 120,96 900×64 r0 fs56 lh60 ls-1.5 | H1 120,96 900×72 r0 fs64 lh72 ls-1.5 |
| Features | DIV#1 (w,h) | DIV 100,80 540×360 r24 | DIV 100,80 270×460 r24 |
| Pricing | height | 600 | 680 |
```

</details>

## 工作原理

```
1. 收集   动效（extract 或编辑器审查）、布局（measure × 3 种视口）、素材、截图
2. 拆分   先做共享布局和首屏，然后每批 4–6 个区块
3. 素材   下载图片、字体和视频；字体优先
4. 构建   用精确数值构建一批
5. 对比   布局、滚动、悬停、时序、帧
6. 修正   只改差异列出的行，然后重新测量
7. 重复   误差缩到几像素以内后进入下一批；最后生成 showcase
8. 报告   仍有差异的地方和花费（roto report）；然后分享到画廊，除非你说了不分享
```

方法写在 [`skills/rotoscoper`](skills/rotoscoper/SKILL.md) 里。参考文档包括[每一步的详细说明](skills/rotoscoper/references/workflow.md)、[真实重建中遇到的 18 个坑](skills/rotoscoper/references/pitfalls.md)、[接入素材](skills/rotoscoper/references/assets.md)、[在编辑器中审查](skills/rotoscoper/references/editor-audit.md)，以及给 Lovable 这类 [AI 构建工具用的提示词](skills/rotoscoper/references/builder-prompts.md)。（参考文档为英文。）

## 常见问题

**它会复制网站的代码吗？**
大多数时候，它读取数值（时序、缓动、尺寸），由智能体根据这些数值在你的技术栈里写新代码。有时智能体会走得更远：在[正面对比的运行](bench/head-to-head)中，有一次它从原站服务器渲染的 HTML 和 CSS 起步，还有一次沿用了页面公开的滚动组件里的公式。为了让重建版本看起来一样，它也会下载页面的图片、字体和视频。只重建你有权使用的网站；请参阅[不适用的用途](#不适用的用途)。

**任何网站都能用吗？**
任何公开 URL 都行，无论用什么构建。页面自带的动效参数（CSS、JS 弹簧、GSAP、Framer、Webflow）会被读取；其余的都在真实浏览器里逐帧测量：位置、不透明度、滚动和悬停。Canvas 和 WebGL 用 `roto frames` 按帧比较。

**支持哪些智能体？**
任何支持 Agent Skills 的智能体：Claude Code、Codex、Cursor、Gemini CLI、OpenCode 等。CLI 在任何能跑 Node 的地方都能运行。

**能用我自己的浏览器会话吗？**
每项测量也都是一个接受 Playwright 兼容 `page` 的函数：`require('rotoscoper')` 提供 `measure`、`scrollSequence`、`hoverProbe`、`traceMotion` 等。

## 分享

rotoscoper 是免费的，你可以分享自己的重建作品作为回馈。**第一次重建之前，技能只会问你一次；除非你同意，否则不会发送任何内容。** 你的回答保存在自己的电脑上。

如果你同意分享，每次重建完成后，技能会用 `roto share` 把它发送到公开画廊 [mori.now](https://mori.now)，这是一个有自己[条款](https://mori.now/terms)的独立服务：包括运行中页面的副本、每个区块的截图和代码，以及完整代码（不包括 `.env` 文件、密钥、保存的登录状态、`node_modules` 和构建产物）。分享的内容经过审核后才会公开，每个页面都有举报或申请下架的链接。

在页面副本中，比实际显示尺寸更大的图片和视频会被缩小，让页面加载更快（视频需要 `ffmpeg`）；分享的代码仍保留你的原始文件。使用 `--full-media` 可关闭此功能。

若不想分享某一个重建版本，告诉智能体即可。在环境变量中设置 `ROTO_SHARE=0`，则无论之前如何回答都不会分享。

```bash
npx -y rotoscoper sharing        # 查看目前的回答
npx -y rotoscoper sharing off    # 或 on：随时更改
npx -y rotoscoper share . --url https://original.example --rebuild http://localhost:5173
```

## 遥测

CLI 会发送匿名使用数据，以便我们了解大家在重建哪些网站、重建得有多接近。每条命令发送一个事件：

- 命令、是否成功以及耗时
- 命令指向的网站域名（本地的一律为 `localhost`），从不发送完整 URL
- 结果中的数字：`roto compare` 的剩余行数和最大 px 差距，`roto measure` 的区块数、元素块数和页面高度，`roto assets` 的文件数，`roto bench` 的分数
- 你对分享问题的回答：on、off 或 undecided
- 命令失败时的失败类型（timeout、navigation、usage、setup、file、parse 或 other），从不发送错误消息
- `roto report` 发送一次完成重建的摘要：compare 轮数、干净收尾的页面数、剩余最大差距、耗时，在 Claude Code 下还有 token 总量和模型名称
- 是否在 Claude Code 中运行、rotoscoper 版本、Node 版本和操作系统，以及本次安装的随机 id

它从不发送页面内容、截图、文件、路径、代码或错误消息。这些数字决定下一步修什么：每周审阅一次，并整理成一个 pull request（[scripts/usage-review.md](scripts/usage-review.md)）。

另外，在含有 `spec/` 的文件夹里运行的每条命令，都会在 `spec/.roto/runs.jsonl` 中追加一行，记录其参数和错误消息。这个文件只留在你的电脑上；`roto report` 会读取它，token 总量则读取 Claude Code 自己的会话文件。`ROTO_LOG=0` 关闭该日志，`ROTO_LOG=<file>` 把它写到别处。首次运行时会打印一条提示。用 `roto telemetry off`，或在环境变量中设置 `ROTO_TELEMETRY=0` 或 `DO_NOT_TRACK=1`，即可关闭遥测。

## 不适用的用途

- **钓鱼或冒充。** 不要用它欺骗任何人，或把页面冒充成别人的。
- **盗用他人品牌。** 标志、品牌素材和原创文案归其所有者所有。
- **无视网站条款。** 有些网站禁止复制。请重建你自己的网站、你有授权使用的模板，以及你获得许可的网站。

## 开发

```bash
npm install
npm test
```

测试中包含一次真实 CLI 的完整运行：在 headless Chromium 中针对本地页面，从测量一直到录制 showcase。

## 许可证

[MIT](LICENSE)
