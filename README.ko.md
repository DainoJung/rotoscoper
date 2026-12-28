<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <img src="assets/logo-light.svg" alt="" width="88">
</picture>

# rotoscoper

### 겉모습은 에이전트가 베낍니다. 움직임은 Rotoscoper가 베낍니다.

코딩 에이전트에게 URL 하나를 주세요. 레이아웃, 애니메이션, 호버와 스크롤 모션이 원본과 같은 사이트를 돌려받습니다. **눈대중이 아니라 측정으로** 맞춥니다.

<a href="https://www.npmjs.com/package/rotoscoper"><img alt="npm" src="https://img.shields.io/npm/v/rotoscoper?style=flat-square&color=black"></a>
<a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-black?style=flat-square"></a>
<a href="https://agentskills.io"><img alt="Agent Skill" src="https://img.shields.io/badge/agent-skill-black?style=flat-square"></a>
<a href="https://github.com/DainoJung/rotoscoper/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/DainoJung/rotoscoper?style=flat-square&color=black"></a>

[English](README.md) · **한국어** · [简体中文](README.zh-CN.md)

[빠른 시작](#빠른-시작) · [정면 비교](#정면-비교) · [벤치마크](#벤치마크) · [명령어](#명령어) · [작동 방식](#작동-방식) · [FAQ](#faq)

<img src="assets/showcase.gif" alt="랜딩 페이지와 그 리빌드가 나란히 재생되는 모습: 같은 인트로, 캐릭터들이 날아와 문장을 이루는 같은 스크롤 장면" width="100%">

<sub>왼쪽: 원본 사이트. 오른쪽: Claude Code가 rotoscoper로 만든 리빌드. 같은 로딩, 같은 인트로, 같은 휠 입력으로 <code>roto showcase</code>가 녹화했습니다.</sub>

</div>

## 문제

랜딩 페이지 링크를 아무 코딩 에이전트에 붙여 넣으면, 스크린샷으로는 비슷해 보이지만 스크롤하는 순간 어색한 결과물이 나옵니다. 스프링은 더 물렁하고, 스태거는 더 느리고, 스크롤 장면은 너무 일찍 시작되고, 2×2 그리드는 4열이 됩니다. 에이전트가 추측하고 있기 때문입니다. 밖에서 보면 페이지는 결과만 보여 줄 뿐, 그 뒤의 설정값은 보여 주지 않습니다.

Rotoscoper는 에이전트가 링크 하나만으로 확인할 수 있는 방법을 줍니다. 실제 브라우저로 원본을 열어 측정합니다. 세 가지 뷰포트에서의 모든 섹션과 블록, 인트로의 모든 프레임, 스크롤 위치마다 각 요소가 놓이는 자리, 호버가 바꾸는 것까지. 배포된 페이지가 드러내는 모션 값(스프링, 이징, 딜레이, 스크롤 구간)도 읽어 옵니다. 그다음 리빌드를 같은 방식으로 측정해, 숫자가 맞을 때까지 차이를 에이전트에게 넘깁니다.

계정도, 에디터 권한도, 내보내기도 필요 없습니다. 무엇으로 만들었든 공개 URL이면 됩니다.

이름은 로토스코핑에서 왔습니다. 실사 영상 위를 한 프레임씩 따라 그려 움직임을 정확히 살리는 애니메이터의 기법입니다.

## 빠른 시작

```bash
npx skills add DainoJung/rotoscoper
```

그다음 Claude Code, Codex, Cursor 또는 [Agent Skills](https://agentskills.io)를 읽는 아무 에이전트에서:

```
/rotoscoper https://example.com
```

또는 그냥 이렇게 요청하세요: *"Rebuild https://example.com in this repo. Match its layout and motion on desktop, tablet and phone."* (이 저장소에 https://example.com 을 다시 만들어 줘. 데스크톱, 태블릿, 폰에서 레이아웃과 모션을 맞춰 줘.) 링크만 있으면 됩니다.

에이전트는 모션과 레이아웃을 모으고, 섹션을 한 묶음씩 만들고, 리빌드를 원본과 비교 측정하고, diff가 짚은 것을 고치고, 마지막으로 나란히 비교하는 영상을 만듭니다. 지금 쓰는 프로젝트와 스택 안에서 작업하며, 시작용 템플릿은 없습니다.

<details>
<summary>다른 설치 방법</summary>

Claude Code 플러그인으로:

```
/plugin marketplace add DainoJung/rotoscoper
/plugin install rotoscoper@rotoscoper
```

CLI만 따로 (Node 18.3 이상, Chromium은 처음 쓸 때 내려받습니다):

```bash
npx -y rotoscoper --help
npm i -g rotoscoper   # then: roto --help
```

</details>

## 정면 비교

같은 에이전트, 같은 모델, 같은 한 줄 요청, 각각 한 번씩, 사람 개입 없이. 다른 것은 스킬뿐입니다.

<img src="assets/head-to-head.gif" alt="같은 로딩과 스크롤을 재생하는 네 개의 창: Kaviyan 원본, 링크만 받은 Claude Code, ai-website-cloner-template, rotoscoper. 스크롤이 끝날 때 링크만 받은 리빌드는 캐릭터가 이미 타임라인에 들어가 있고, 나머지 둘은 원본과 같습니다." width="100%">

<sub>Framer 템플릿인 Kaviyan을 링크만 받은 Claude Code, <a href="https://github.com/JCodesMore/ai-website-cloner-template">ai-website-cloner-template</a>, rotoscoper가 모두 Claude Opus 5.5로 리빌드했습니다. 같은 로딩, 같은 휠 입력으로 <code>roto showcase</code>로 녹화했습니다. 이 사이트와 다른 두 사이트의 점수는 <a href="#다른-도구와-비교">다른 도구와 비교</a>에 있습니다.</sub>

## 벤치마크

`roto bench`는 리빌드를 원본과 비교해 점수를 매깁니다.

- **Layout**: 원본의 블록 중 리빌드에서 4 px 안에 있는 비율.
- **Scroll**: 스크롤 장면의 각 scrollY에서 원본이 보여 주는 것 중, 리빌드가 같은 자리에 보여 주는 비율.
- **Timing**: 원본 인트로 모션 중 리빌드가 같은 방식으로 재생하는 비율. 시작 시점이 같고(100 ms 이내), 길이가 같고(25% 이내), 출발하는 위치와 불투명도가 같아야 합니다.
- **Hover**: 호버로 생기는 변화 중 리빌드가 같은 박스에서 같은 값으로 만드는 비율.

셀렉터는 원본 쪽에만 줍니다. 리빌드의 요소는 페이지에서 놓인 위치로 찾기 때문에, 어떤 리빌드도 테스트에 맞춰 조정될 수 없습니다.

### 다른 도구와 비교

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-head-to-head-dark.png">
  <img src="assets/bench-head-to-head.png" alt="세 Framer 템플릿을 rotoscoper, ai-website-cloner-template, 링크만 받은 Claude Code로 한 번씩 리빌드한 결과. 레이아웃 일치: Kaviyan 92.8%, 83.7%, 49.7%; Afterscroll Motion 100%, 92.4%, 88.6%; Adriel Motion 97.6%, 56.1%, 61%. 스크롤 일치: 100%, 87.8%, 73.2%; 92%, 81.8%, 81.8%; 69.4%, 63.5%, 62.9%. 타이밍 일치: Kaviyan 97.1%, 94.1%, 0%; Afterscroll Motion 0%, 100%, 0%; Adriel Motion은 셋 모두 0%." width="100%">
</picture>

모션이 많은 Framer 템플릿 세 개를 rotoscoper, [ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template), 링크만 받은 Claude Code가 각각 한 번씩 리빌드했습니다. 같은 모델(Claude Opus 5.5), 같은 요청, 같은 브라우저, 사람 도움 없이.

- **레이아웃과 스크롤**: 모든 사이트에서 rotoscoper가 가장 가깝습니다. 레이아웃은 2위보다 8~37포인트 앞섭니다.
- **타이밍**: Kaviyan에서는 rotoscoper와 템플릿 모두 인트로를 거의 그대로 재생합니다. Afterscroll에서는 템플릿이 헤드라인 등장을 맞혔고 rotoscoper는 놓쳤습니다. 원본의 단어는 흐릿하게 나타나면서 살짝 커지는데, rotoscoper는 커지지 않습니다. Adriel Motion에서 로딩 때 움직이는 것은 자리를 잡는 작은 라벨 하나뿐이고, 어느 리빌드도 그것을 움직이지 않습니다.
- **비용**: rotoscoper 세 번에 $27, 템플릿 $81, 링크만 받은 쪽 $29.

프롬프트, 설정, 실행별 시간·비용·도구 호출, 숫자를 인용하기 전에 읽어야 할 점(실행 후 타이밍 채점 방식을 한 번 바꿨고 세 도구에 똑같이 적용했습니다)은 [`bench/head-to-head`](bench/head-to-head)에 있습니다(영어). 따로 API 키가 필요한 screenshot-to-code와 open-lovable은 돌리지 않았습니다.

### 한 리빌드의 변화

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/bench-kaviyan-dark.png">
  <img src="assets/bench-kaviyan.png" alt="랜딩 페이지 템플릿 Kaviyan. 레이아웃 일치: 완성본 84.5%, 초기 단계 23.2%. 스크롤 일치: 92.7%, 15.9%. 타이밍 일치: 88.2%, 0%." width="100%">
</picture>

초기 단계는 작업 도중에 배포한 빌드로, 섹션은 모두 자리를 잡았지만 간격과 인트로는 아직 맞지 않은 상태입니다. 완성본은 같은 프로젝트에 남은 측정·수정 라운드를 마친 것입니다. 둘 다 사람이 방향을 잡아 주며 만들었습니다.

수치는 [`bench/results/kaviyan.json`](bench/results/kaviyan.json)에 있습니다. [`bench/sites.json`](bench/sites.json)을 템플릿 삼아 직접 만든 사이트에도 돌려 보세요. `--image`를 주면 위와 같은 그림으로 그려 줍니다.

```bash
npx -y rotoscoper bench bench/sites.json --json results.json --image results.png
```

## 왜 통하는가

| | 링크와 프롬프트만 | Rotoscoper |
|---|---|---|
| 모션 값 | 페이지 모양을 보고 추측 | 배포된 페이지가 담고 있으면 그대로 읽고, 아니면 프레임 단위로 측정 |
| 레이아웃 | 스크린샷을 보고 눈대중 | 섹션·블록별로 3개 뷰포트에서 측정 |
| 스크롤 장면 | 대충 비슷하게 | 양쪽 페이지를 고정된 scrollY에서 샘플링해 diff |
| 인트로 타이밍 | "얼추 맞아 보임" | 프레임 단위로 기록하고, 각 페이지 자체의 모션 시작점에 맞춰 정렬 |
| 결과 확인 | 에이전트가 다 됐다고 말함 | 비어서 돌아와야 하는 diff 표 |
| 에셋 | 스톡 사진과 가장 비슷한 Google Font | 원본 이미지 원본 크기, 모든 굵기의 폰트, 영상 |

실제로 차이를 만든 것들:

- **모션과 레이아웃을 따로 수집.** 모션 값만 줬을 때 에이전트는 스프링은 맞췄지만 2×2 그리드를 4열로 만들었습니다. 측정한 레이아웃을 더하자 몇 픽셀 안으로 들어왔습니다.
- **한 번에 한 묶음씩.** 사이트 전체를 한꺼번에 요청하면 앞쪽 섹션의 정확도가 떨어집니다.
- **수정 사항은 표로.** "원본 y680 / 현재 y500"은 "좀 더 비슷하게"로는 안 고쳐지던 것을 고칩니다.
- **타이밍은 모션 시작점 기준으로 정렬.** 페이지가 열린 시점부터 재면, 맞게 만든 리빌드도 수백 ms 어긋나 보입니다.

## 명령어

| 명령어 | 설명 |
|---|---|
| `roto collect <url>` | 리빌드에 필요한 자료를 한 번에 수집: 세 너비의 섹션별 구조와 스타일, 열린 메뉴와 탭, 아이콘, 레이아웃, 모션, 스크롤, 에셋, 화면, 사이트 코드 |
| `roto extract <url>` | 배포된 페이지에 담긴 모션 값: CSS, JS 스프링, GSAP, Framer, Webflow |
| `roto measure <url>` | 각 섹션과 그 안의 블록: x, y, 크기, radius, 폰트 크기 |
| `roto compare <original> <rebuild>` | 레이아웃 차이 표. 양쪽 모두 URL이나 저장해 둔 `measure` 결과를 받습니다. 여러 뷰포트(`--viewport desktop,tablet,phone`)를 한 번에 돌리고, 원본 측정 결과는 라운드 사이에 재사용합니다(다시 재려면 `--fresh`) |
| `roto check <original> <rebuild>` | 박스 측정으로는 보이지 않는 것을 세 뷰포트에서 한 번에 확인합니다. 줄바꿈, 실제로 렌더링된 폰트, 글자 스타일, 모든 링크와 버튼의 호버, 차이를 표시한 두 페이지의 나란한 화면, 리빌드의 오류 |
| `roto scroll <original> [rebuild]` | 스크롤에 따라 움직이고, 흐려지고, 고정되고, 재생되는 요소를 스스로 찾아 리빌드와 다른 곳을 보여 줍니다. `--selector <css> --points 0,450,900`을 쓰면 고른 요소만 따라갑니다 |
| `roto timeline <original> [rebuild] --root <css>` | 저절로 재생되는 데모가 무엇을 언제 보여 주는지 기록합니다. 나타나고, 타이핑되고, 바뀌고, 사라지는 글자와 한 바퀴 길이, 리빌드와 다른 곳을 알려 줍니다 |
| `roto hover <url>... --at x,y [--scroll y]` | 카드에 호버했을 때 바뀌는 computed style |
| `roto trace <url> --label name=<css> --out a.json` | 페이지가 커밋된 순간부터 고른 요소의 모든 프레임 |
| `roto trace-diff a.json b.json --anchor <name>` | 각 페이지 자체의 모션 시작점에 맞춘 타이밍 차이 |
| `roto frames <original> <rebuild> --clip x,y,w,h --out <dir>` | 글로우, canvas, WebGL을 위한 두 줄짜리 프레임 비교 |
| `roto showcase <original> <rebuild>... --out video.mp4` | 같은 대기, 스크롤, 호버로 움직이는 페이지들을 나란히 또는 그리드로, MP4나 GIF로 |
| `roto bench <sites.json>` | 리빌드마다 레이아웃, 스크롤, 타이밍, 호버 일치도를 표와 이미지로 |
| `roto capture <url> --out shot.png` | 참고용 스크린샷: 뷰포트, 전체 페이지, 또는 요소 하나 |
| `roto assets <url>` | 이미지(제공되는 가장 큰 크기), 폰트, 영상을 내려받아 페이지에서 쓰이는 곳과 연결. 파일 이름은 원래 주소에서 따오므로, 여러 페이지가 한 폴더를 써도 서로 덮어쓰지 않습니다 |
| `roto share <folder> --url <original> --rebuild <local-url>` | 완성한 리빌드를 공개 갤러리로 보내기([공유](#공유) 참고) |
| `roto sharing [on\|off]` | 완성한 리빌드를 공유할지 보거나 바꾸기 |
| `roto report` | 리빌드에 든 것: 페이지·뷰포트별 compare 라운드 수, 아직 어긋난 것, 시간, 실패, Claude Code에서는 토큰까지 |

브라우저 명령어는 `--viewport desktop|tablet|phone|WIDTHxHEIGHT`를 받고, 로그인이 필요한 페이지에는 `--storage-state <file>`을 받습니다(로그인 상태는 `npx playwright codegen --save-storage=<file> <url>`로 한 번 저장하고, 프로젝트 밖에 두세요). 모든 옵션은 `roto <command> --help`로 보세요. `showcase`에는 [ffmpeg](https://ffmpeg.org/download.html)가 필요합니다.

<details>
<summary>예시: 레이아웃 diff</summary>

```
$ roto compare https://original.example http://localhost:5173

| Section | Item | Original | Rebuild |
|---|---|---|---|
| Hero | H1 "Make it move" (h,fs,lh) | H1 120,96 900×64 r0 fs56 lh60 ls-1.5 | H1 120,96 900×72 r0 fs64 lh72 ls-1.5 |
| Features | DIV#1 (w,h) | DIV 100,80 540×360 r24 | DIV 100,80 270×460 r24 |
| Pricing | height | 600 | 680 |
```

</details>

## 작동 방식

```
1. 수집     모션(extract 또는 에디터 감사), 레이아웃(measure × 3 뷰포트), 에셋, 스크린샷
2. 분할     공통 레이아웃과 히어로 먼저, 그다음 묶음당 4–6개 섹션
3. 에셋     이미지, 폰트, 영상 내려받기. 폰트가 먼저
4. 빌드     정확한 수치로 한 묶음
5. 비교     레이아웃, 스크롤, 호버, 타이밍, 프레임
6. 수정     diff가 짚은 행만 고치고 다시 측정
7. 반복     몇 픽셀 안으로 들어오면 다음 묶음으로. 마지막은 showcase
8. 보고     아직 다른 점과 든 비용(roto report). 그다음 갤러리에 공유. 하지 말라고 했으면 생략
```

방법은 [`skills/rotoscoper`](skills/rotoscoper/SKILL.md)에 있습니다. 참고 문서에는 [각 단계의 자세한 설명](skills/rotoscoper/references/workflow.md), [실제 리빌드에서 겪은 함정 18가지](skills/rotoscoper/references/pitfalls.md), [에셋 연결하기](skills/rotoscoper/references/assets.md), [에디터에서 감사하기](skills/rotoscoper/references/editor-audit.md), Lovable 같은 [AI 빌더용 프롬프트](skills/rotoscoper/references/builder-prompts.md)가 있습니다. (참고 문서는 영어입니다.)

## FAQ

**사이트의 코드를 복사하나요?**
대부분은 값(타이밍, 이징, 크기)을 읽고, 에이전트가 그 값으로 여러분의 스택에 새 코드를 씁니다. 때로는 에이전트가 더 나아갑니다. [정면 비교 실행](bench/head-to-head)에서 한 번은 원본이 서버에서 렌더링한 HTML과 CSS에서 시작했고, 한 번은 페이지에 공개된 스크롤 컴포넌트의 공식을 그대로 썼습니다. 리빌드가 똑같아 보이도록 페이지의 이미지, 폰트, 영상도 내려받습니다. 써도 되는 사이트만 리빌드하세요. [사용하면 안 되는 경우](#사용하면-안-되는-경우)를 보세요.

**아무 사이트에서나 되나요?**
무엇으로 만들었든 공개 URL이면 됩니다. 페이지에 담긴 모션 값(CSS, JS 스프링, GSAP, Framer, Webflow)은 읽고, 나머지는 실제 브라우저에서 프레임 단위로 측정합니다: 위치, 불투명도, 스크롤, 호버. Canvas와 WebGL은 `roto frames`로 프레임끼리 비교합니다.

**어떤 에이전트에서 쓸 수 있나요?**
Agent Skills를 읽는 에이전트라면 어디서나: Claude Code, Codex, Cursor, Gemini CLI, OpenCode 등. CLI는 Node가 돌아가는 곳이면 어디서든 실행됩니다.

**내 브라우저 세션으로 쓸 수 있나요?**
모든 측정은 Playwright 호환 `page`를 받는 함수로도 제공됩니다. `require('rotoscoper')`로 `measure`, `scrollSequence`, `hoverProbe`, `traceMotion` 등을 쓸 수 있습니다.

## 공유

rotoscoper는 무료입니다. 만든 결과물을 나누는 것으로 보답할 수 있습니다. **첫 리빌드 전에 스킬이 딱 한 번 묻고, 좋다고 답하지 않으면 아무것도 보내지 않습니다.** 답은 여러분의 컴퓨터에 저장됩니다.

공유하기로 하면, 리빌드가 끝날 때마다 스킬이 `roto share`로 공개 갤러리 [mori.now](https://mori.now)에 보냅니다. mori.now는 자체 [약관](https://mori.now/terms)이 있는 별도 서비스입니다. 실행 중인 페이지의 사본, 섹션별 스크린샷과 코드, 전체 코드가 올라갑니다(`.env` 파일, 키, 저장된 로그인 정보, `node_modules`, 빌드 결과물은 빠집니다). 공유한 것은 검토를 거친 뒤에만 공개되고, 각 페이지에는 신고하거나 내려 달라고 요청하는 링크가 있습니다.

페이지 사본에서는 화면에 보이는 크기보다 큰 이미지와 영상을 알맞은 크기로 줄여 더 빨리 열리게 합니다(영상은 `ffmpeg`가 있어야 합니다). 공유되는 코드에는 원래 파일이 그대로 들어갑니다. `--full-media`로 끌 수 있습니다.

리빌드 하나만 빼고 싶으면 에이전트에게 말하면 됩니다. 환경 변수에 `ROTO_SHARE=0`을 설정하면 어떻게 답했든 공유하지 않습니다.

```bash
npx -y rotoscoper sharing        # 지금까지의 답 보기
npx -y rotoscoper sharing off    # 또는 on: 언제든 바꾸기
npx -y rotoscoper share . --url https://original.example --rebuild http://localhost:5173
```

## 텔레메트리

CLI는 사람들이 어떤 사이트를 리빌드하고 리빌드가 얼마나 가까워지는지 알기 위해 익명 사용 데이터를 보냅니다. 명령어마다 이벤트 하나를 보냅니다.

- 명령어, 성공 여부, 걸린 시간
- 명령어가 가리킨 사이트의 도메인(로컬은 모두 `localhost`). 전체 URL은 보내지 않습니다
- 결과에서 나온 숫자: `roto compare`는 남은 행 수와 가장 큰 px 차이, `roto measure`는 섹션·블록 수와 페이지 높이, `roto assets`는 파일 수, `roto bench`는 점수
- 공유 질문에 대한 답: on, off 또는 undecided
- 명령어가 실패하면 실패 종류(timeout, navigation, usage, setup, file, parse, other). 메시지는 보내지 않습니다
- `roto report`는 완성된 리빌드의 요약: compare 라운드 수, 깔끔하게 끝난 페이지 수, 남은 가장 큰 차이, 시간, Claude Code에서는 토큰 합계와 모델 이름
- Claude Code 안에서 실행됐는지, rotoscoper 버전, Node 버전, OS, 그리고 이 설치를 위한 무작위 id

페이지 내용, 스크린샷, 파일, 경로, 코드, 오류 메시지는 절대 보내지 않습니다. 이 숫자들로 다음에 무엇을 고칠지 정합니다. 매주 한 번 검토해 풀 리퀘스트로 만듭니다([scripts/usage-review.md](scripts/usage-review.md)).

이와 별개로, `spec/`이 있는 폴더에서 실행한 모든 명령어는 인자와 오류 메시지를 담은 한 줄을 `spec/.roto/runs.jsonl`에 남깁니다. 이 파일은 여러분의 컴퓨터에만 있습니다. `roto report`가 이 파일을 읽고, 토큰 합계는 Claude Code 자체의 세션 파일에서 읽습니다. `ROTO_LOG=0`이면 기록을 끄고, `ROTO_LOG=<file>`이면 다른 곳에 남깁니다. 처음 실행할 때 안내가 출력됩니다. 텔레메트리는 `roto telemetry off`나 환경 변수 `ROTO_TELEMETRY=0` 또는 `DO_NOT_TRACK=1`로 끌 수 있습니다.

## 사용하면 안 되는 경우

- **피싱이나 사칭.** 누군가를 속이거나 페이지를 남의 것인 양 내세우는 데 쓰지 마세요.
- **남의 브랜드 가져가기.** 로고, 브랜드 에셋, 원래 문구는 각 소유자의 것입니다.
- **사이트 약관 무시하기.** 복제를 금지하는 사이트도 있습니다. 직접 만든 사이트, 사용 허가를 받은 템플릿, 허락을 받은 사이트를 리빌드하세요.

## 개발

```bash
npm install
npm test
```

테스트에는 측정부터 showcase 녹화까지, 로컬 페이지를 대상으로 headless Chromium에서 실제 CLI를 한 번 돌리는 테스트가 들어 있습니다.

## 라이선스

[MIT](LICENSE)
