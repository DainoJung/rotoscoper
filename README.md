# site-motion-replicator

웹사이트의 **레이아웃뿐 아니라 애니메이션·hover·스크롤 연출까지** 원본과 숫자로 맞춰서 재현하는 방법론과 도구 모음입니다.

AI 코딩 도구(Lovable, Claude Code 등)에 "이 사이트처럼 만들어줘"라고 하면 대체로 비슷하게는 나옵니다. 하지만 다음 같은 부분은 거의 항상 어긋납니다.
- 스프링 강도, 지연, 순차 등장 간격
- hover 시 회전 각도, 배경색
- 스크롤 단계별 위치
- 카드 크기와 열 개수

이 저장소는 그 차이를 **눈대중이 아니라 측정값으로** 줄이는 작업 흐름을 정리한 것입니다.

> 이 저장소에는 특정 사이트나 템플릿의 코드, 디자인 값, 문구, 이미지가 들어 있지 않습니다. 방법과 범용 스크립트만 있습니다.
> 재현 대상은 **본인이 권리를 가진 사이트, 라이선스가 허용하는 템플릿, 또는 허락받은 사이트**로 한정하세요. 자세한 내용은 [docs/legal.md](docs/legal.md)를 참고하세요.

## 핵심 아이디어

| 무엇을 | 어디서 얻나 | 왜 |
|---|---|---|
| **모션 값** (spring, bezier, delay, stagger, hover 상태, 스크롤 범위) | 편집기가 있으면 편집기 AI의 **읽기 전용 audit**, 링크만 있으면 배포된 HTML·CSS·JS에서 **`motion-extract`로 추출** | 화면을 밖에서 보면 결과만 보이고 설정값은 보이지 않습니다 |
| **레이아웃 값** (섹션 높이, 요소 x·y·w·h, 둥근 모서리, 글자 크기) | 배포된 사이트를 **브라우저에서 직접 측정** | audit과 코드에는 모션은 있어도 최종 배치는 잘 안 보입니다 |
| **이미지** | 원본 이미지는 쓰지 않고 **같은 크기·crop·역할로 생성** (`img-gen`) | 사진·썸네일은 대개 원작자의 작품입니다. 크기와 구도만 맞으면 재현에는 충분합니다 |
| **검증** | 원본과 재현본을 **같은 화면 크기, 같은 스크롤 위치, 같은 hover 상태, 같은 모션 시작 시점**에서 숫자로 비교 | "다 했다"는 AI의 보고와 실제 결과는 자주 다릅니다 |

## 작업 흐름

```
1. 수집     모션: 편집기 audit 또는 motion-extract
            레이아웃: 라이브 측정(3개 화면 크기)   이미지: inventory
2. 분할     페이지/섹션 단위 묶음으로 나눔 (한 번에 1묶음)
3. 이미지   img-gen으로 생성 → 크기·crop 맞춤 → blur·모바일 사본
4. 구현     AI 코딩 도구에 모션 값 + 측정값 + 이미지 manifest + 참고 캡처를 함께 전달
5. 비교     geometry / scroll / hover / 모션 타이밍(시작 시점 정렬) / 프레임
6. 수정     차이 나는 항목만 "원본 값 vs 현재 값" 표로 다시 전달
7. 반복     몇 px 수준이 될 때까지 5~6 반복 → 다음 묶음
```

자세한 단계는 [docs/workflow.md](docs/workflow.md)에 있습니다.

## 구성

```
scripts/
  motion-extract.js     URL만으로 모션 값 추출 (Framer, CSS, GSAP, Webflow, 그 밖의 JS)     Node
  section-geometry.js   섹션 목록 + 섹션 안 주요 요소의 위치·크기·radius·글자 값 덤프        페이지 안
  compare.js            두 geometry 덤프를 비교해 차이 표 생성                              Node
  scroll-sequence.js    지정한 scrollY 지점마다 요소 위치·크기 샘플링                        page
  hover-probe.js        특정 지점 hover 전후 computed style 차이 추출                       page
  motion-trace.js       요소의 움직임을 매 프레임 기록하고, 시작 시점을 맞춰 비교              page + Node
  frame-strip.js        빛·canvas처럼 위치로 못 재는 효과를 연속 캡처해 나란히 보기            page
  responsive-frame.js   창 크기를 못 바꿀 때 iframe으로 태블릿·폰 폭 측정                    page
  image-inventory.js    섹션이 쓰는 모든 이미지의 크기·crop·역할 목록                       페이지 안
  img-gen.js            이미지 생성 계획·생성·크기 맞춤·사본 만들기                         Node + ffmpeg
prompts/
  editor-audit.md       편집기 AI에 모션 설정값을 읽기 전용으로 뽑게 하는 요청문
  img-gen.md            이미지 생성 순서와 prompt 쓰는 법
  build-batch.md        AI 코딩 도구에 묶음 단위로 구현을 맡기는 요청문
  fix-from-diff.md      비교 결과로 수정 요청하는 요청문
  autonomous-run.md     Claude Code 등에 끝까지 자율 진행시키는 요청문
docs/
  workflow.md           단계별 상세 방법
  pitfalls.md           실제로 겪은 함정과 해결법
  legal.md              라이선스·저작권 주의사항
test/                   계산하는 부분의 테스트 (npm test)
```

스크립트가 도는 곳은 세 가지입니다.

| 표시 | 어디서 | 방법 |
|---|---|---|
| **페이지 안** | 브라우저 콘솔, Playwright, Aside REPL | 콘솔에 함수를 붙여 넣고 호출하거나 `page.evaluate(fn, opts)` |
| **page** | Playwright, Aside REPL | Playwright 호환 `page` 객체를 넘겨 호출 (콘솔에서는 안 됩니다) |
| **Node** | 터미널 | `node scripts/<이름>.js ...` (Node 18 이상, 의존성 없음) |

`img-gen`은 ffmpeg와 이미지 생성 도구가 필요합니다. 기본은 [image-use](https://github.com/leeguooooo/image-use)이고, `IMG_GEN_CMD`로 바꿀 수 있습니다([prompts/img-gen.md](prompts/img-gen.md)).

## 실제로 효과가 있었던 것
- **모션과 레이아웃을 따로 수집하기.** 편집기 audit만 넘겼을 때 AI는 모션은 맞췄지만 2×2 그리드를 4열로 바꾸고 제목도 한 단계 크게 만들었습니다. 측정값을 같이 넘기자 몇 px 안으로 맞춰졌습니다.
- **링크만 있어도 모션 값은 나옵니다.** Framer는 등장 효과가 HTML에, hover·스크롤 효과가 번들에 숫자로 남아 있습니다. 직접 짠 사이트는 CSS와 JS가 그대로 읽힙니다.
- **한 번에 한 묶음씩.** 전체를 한 번에 맡기면 앞 섹션의 정확도가 떨어집니다.
- **수정 요청은 표로.** "더 비슷하게"보다 "원본 y680 / 현재 y500" 같은 표가 훨씬 정확하게 고쳐집니다.
- **스크롤 연출은 scrollY 샘플링으로.** 0/450/900/… 지점마다 위치·크기를 찍어 비교하면 연출 타이밍 차이가 숫자로 드러납니다.
- **모션 타이밍은 시작 시점을 맞춰서.** 페이지를 연 시점 기준으로 재면, 맞게 만든 재현본도 수백 ms 어긋나 보입니다.

## 테스트

```bash
npm test
```

## 라이선스
MIT (스크립트와 문서에 한함). [docs/legal.md](docs/legal.md)를 꼭 읽어주세요.
