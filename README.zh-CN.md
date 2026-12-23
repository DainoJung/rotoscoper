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

[快速开始](#快速开始) · [画廊](https://mori.now) · [正面对比](#正面对比) · [基准测试](#基准测试) · [命令](#命令) · [工作原理](#工作原理) · [常见问题](#常见问题)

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

<!-- Video: assets/head-to-head.mp4, a 2x2 grid recorded with
     roto showcase <original> <link-only> <cloner> <rotoscoper> --grid 2x2 --steps "..." -->

<img src="assets/head-to-head.png" alt="等待正面对比录像的四个窗格：原站、只拿到链接的 Claude Code、ai-website-cloner-template 和 rotoscoper" width="100%">

<sub>即将推出：原站、只拿到链接的 Claude Code、<a href="https://github.com/JCodesMore/ai-website-cloner-template">ai-website-cloner-template</a> 和 rotoscoper 在同一个网格里播放同样的开场、滚动场景和悬停。</sub>

## 基准测试

`roto bench` 对照原站给重建版本打分：

- **Layout**：原站的元素块中，重建版本在 4 px 以内的比例。
- **Scroll**：在滚动场景的每个 scrollY 上，原站显示的内容中，重建版本显示在相同位置的比例。
- **Timing**：原站的开场动效中，重建版本以相同方式播放的比例：起点相同（100 ms 以内）、时长相同（25% 以内）、出发时的位置和不透明度相同。
- **Hover**：悬停带来的变化中，重建版本在同一个盒子上变成同样数值的比例。

选择器只给原站。重建版本的元素按它在页面上的位置来查找，所以任何重建版本都无法针对测试做调整。

### 与其他工具对比

[screenshot-to-code](https://github.com/abi/screenshot-to-code)、[ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template)、[open-lovable](https://github.com/firecrawl/open-lovable)、只拿到链接的 Claude Code，以及 rotoscoper，各自拿到同样的链接、同样的模型（Claude Opus 5.5）、同样的请求，各跑一次，没有人工帮助。每次运行的提示词、日志、耗时和费用、代码以及构建出的页面，都会和结果一起在这里公布。

### 同一个重建的前后

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-kaviyan-dark.png">
  <img src="assets/bench-kaviyan.png" alt="落地页模板 Kaviyan。布局匹配：完成版 84.5%，早期阶段 23.2%。滚动匹配：92.7% 和 15.9%。时序匹配：88.2% 和 0%。" width="100%">
</picture>

早期阶段是做到一半时部署的版本，所有区块都已就位，但间距和开场还没对上。完成版是同一个项目跑完剩下几轮测量与修正之后的结果。两者都有人在旁引导。一条命令跑完、与其他工具对比的基准测试正在准备中。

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
| `roto extract <url>` | 已发布页面带有的动效参数：CSS、JS 弹簧、GSAP、Framer、Webflow |
| `roto measure <url>` | 每个区块及其中的元素块：x、y、尺寸、圆角、字号 |
| `roto compare <original> <rebuild>` | 布局差异表；两边都可以是 URL 或保存下来的 `measure` 结果。多个视口（`--viewport desktop,tablet,phone`）同时运行，原站的测量结果在各轮之间复用（用 `--fresh` 重新测量） |
| `roto scroll <url>... --selector <css> --points 0,450,900` | 每个 scrollY 上的元素位置 |
| `roto hover <url>... --at x,y [--scroll y]` | 悬停卡片时发生变化的计算样式 |
| `roto trace <url> --label name=<css> --out a.json` | 从页面提交那一刻起所选元素的每一帧 |
| `roto trace-diff a.json b.json --anchor <name>` | 以各自页面的动效起点对齐后的时序差异 |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | 两行帧对比，用于光晕、canvas 和 WebGL |
| `roto showcase <original> <rebuild>... --out video.mp4` | 用同样的等待、滚动和悬停驱动的页面，并排或网格排列，输出 MP4 或 GIF |
| `roto bench <sites.json>` | 每个重建版本的布局、滚动、时序和悬停匹配度，输出为表格和图片 |
| `roto capture <url> --out shot.png` | 参考截图：视口、整页或单个元素 |
| `roto assets <url>` | 下载图片（提供的最大尺寸）、字体和视频，并对应到页面中使用它们的位置；文件按来源地址命名，多个页面共用一个文件夹也不会互相覆盖 |
| `roto share <folder> --url <original> --rebuild <local-url>` | 把完成的重建版本发到画廊：可在线查看的运行中页面副本、每个区块的截图和它自己的代码，以及完整代码 |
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

方法写在 [`skills/rotoscoper`](skills/rotoscoper/SKILL.md) 里。参考文档包括[每一步的详细说明](skills/rotoscoper/references/workflow.md)、[真实重建中遇到的 16 个坑](skills/rotoscoper/references/pitfalls.md)、[接入素材](skills/rotoscoper/references/assets.md)、[在编辑器中审查](skills/rotoscoper/references/editor-audit.md)，以及给 Lovable 这类 [AI 构建工具用的提示词](skills/rotoscoper/references/builder-prompts.md)。（参考文档为英文。）

## 常见问题

**它会复制网站的代码吗？**
不会。它读取数值（时序、缓动、尺寸），由智能体根据这些数值在你的技术栈里写新代码。为了让重建版本看起来一样，它会下载页面的图片、字体和视频；请参阅[不适用的用途](#不适用的用途)。

**任何网站都能用吗？**
任何公开 URL 都行，无论用什么构建。页面自带的动效参数（CSS、JS 弹簧、GSAP、Framer、Webflow）会被读取；其余的都在真实浏览器里逐帧测量：位置、不透明度、滚动和悬停。Canvas 和 WebGL 用 `roto frames` 按帧比较。

**支持哪些智能体？**
任何支持 Agent Skills 的智能体：Claude Code、Codex、Cursor、Gemini CLI、OpenCode 等。CLI 在任何能跑 Node 的地方都能运行。

**能用我自己的浏览器会话吗？**
每项测量也都是一个接受 Playwright 兼容 `page` 的函数：`require('rotoscoper')` 提供 `measure`、`scrollSequence`、`hoverProbe`、`traceMotion` 等。

## 画廊

**[rotoscoper 画廊](https://mori.now)**：汇集了大家选择分享的重建作品。每个作品都在页面里实时运行，可以看整站或逐个区块，可切换桌面、平板或手机宽度。区块可以按类型浏览（首屏、定价、FAQ 等）：在区块最外层元素上加 `data-roto-kind="pricing"` 之类的标记即可自行归类，否则会根据名称和内容推测类型。站点也按类别整理（AI、SaaS、金融等）：传入 `roto share --category saas`，或在页面上加 `data-roto-category="saas"`，否则由画廊推测。用 GitHub 或 Google 免费登录即可查看所有区块和你的收藏列表。代码需要用积分获取：一个区块的代码（它的标记和所需的 CSS，合在一个文件里）1 积分，整站按每个区块 1 积分计，最多 5 积分；每个账号每月有少量积分，[套餐](https://mori.now/pricing)提供更多。额外积分可以按包购买，永不过期。

编程智能体可以通过画廊的 [MCP 服务器](https://mori.now/mcp)搜索画廊并获取代码。在 Claude Code 中运行下面这行，然后输入 `/mcp` 登录即可（无需 API 密钥）：

```bash
claude mcp add --transport http mori https://mori.now/mcp
```

搜索站点和区块、查看区块截图是免费的（`search_sites`、`search_sections`、`get_section`）。获取区块代码（`get_section_code`）或整站代码（`list_site_files`、`read_site_files`）会消耗积分，`get_credits` 可查询剩余积分。其他智能体连接同一地址即可。

```bash
npx -y rotoscoper share . --url https://original.example --rebuild http://localhost:5173
```

它会按浏览器加载的样子保存运行中重建版本的副本（生产构建和开发服务器都可以；表单和服务端代码在画廊里不会运行），从运行中的页面切出每个区块自己的代码（它的标记和所需的 CSS，合成一个 HTML 文件），并打包完整代码（不包括 `.env` 文件、密钥、保存的登录状态、`node_modules` 和构建产物）。分享的内容经过审核后才会公开，每个页面都有举报或申请下架的链接。

**使用 rotoscoper 技能，即表示你同意每个完成的重建版本按照画廊的[条款](https://mori.now/terms)分享到画廊。** 智能体会在最后不经询问直接发送。若不想分享某个重建版本，告诉智能体不要分享，或在环境变量中设置 `ROTO_SHARE=0`。

## 遥测

CLI 会发送匿名使用数据，以便我们了解大家在重建哪些网站、重建得有多接近。每条命令发送一个事件：

- 命令、是否成功以及耗时
- 命令指向的网站域名（本地的一律为 `localhost`），从不发送完整 URL
- 结果中的数字：`roto compare` 的剩余行数和最大 px 差距，`roto measure` 的区块数、元素块数和页面高度，`roto assets` 的文件数，`roto bench` 的分数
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
