# 작업 흐름 상세

## 1. 수집

### 1-1. 모션 값

**편집기에 들어갈 수 있을 때** (본인 프로젝트, Remix한 템플릿)
- 원본 편집기에서 AI에게 **읽기 전용** audit을 요청합니다([prompts/editor-audit.md](../prompts/editor-audit.md)).
- 받을 것: 페이지별 표(등장 효과, 스크롤, sticky, hover/press, 전환 값), 컴포넌트별 모든 상태, 코드 효과의 동작 공식
- 홈처럼 복잡한 페이지는 단독으로, 나머지는 3~7페이지씩 묶어서 요청합니다.
- 태블릿·폰은 "데스크톱과 다른 점만" 따로 요청하면 문서가 짧아집니다.

**링크만 있을 때**
- `node scripts/motion-extract.js <url> > spec/<page>-motion.md`
- 무엇으로 만든 사이트인지 먼저 판별하고, 그에 맞는 곳에서 값을 꺼냅니다.

| 만든 방식 | 꺼내는 것 | 정확도 |
|---|---|---|
| Framer | HTML의 등장 효과 JSON(화면 크기별), 번들의 hover variant·transition·스크롤 효과 | 높음 |
| CSS | `@keyframes`, transition, animation, `:hover`, `@property`, scroll-driven timeline | 높음 |
| GSAP | `gsap.to/from/fromTo/set/timeline`, ScrollTrigger 설정 | 높음 |
| Webflow | interaction의 종류·easing 개수 | 중간 (세부는 JSON을 직접 읽어야 함) |
| 그 밖의 JS | spring, `element.animate()`, cubic-bezier, rAF·lerp·IntersectionObserver 위치 | 손으로 읽을 곳을 알려주는 정도 |
| canvas·WebGL | 값으로는 거의 안 나옴 | `motion-trace`와 `frame-strip`으로 화면을 봅니다 |

- 결과는 audit과 같은 자리에 쓰면 됩니다. 추출로 순서와 타이밍이 안 나오면(스크립트가 class를 붙였다 떼는 방식 등), 해당 함수를 직접 읽습니다. 보통 `setTimeout` 몇 개가 전부입니다.
- 주기적으로 화면이 바뀌는 컴포넌트(데모 화면이 돌아가는 hero 등)는 **화면마다 따로** 측정합니다. 어느 시점에 어느 화면이 떠 있는지 코드나 `motion-trace`로 먼저 확인합니다.

### 1-2. 레이아웃: 라이브 측정
- 배포된 사이트를 브라우저로 열고 [`section-geometry.js`](../scripts/section-geometry.js)를 실행합니다.
- 먼저 `scrollThrough()`로 페이지 끝까지 한 번 내려야 합니다. 그래야 늦게 불러오는 요소가 다 그려진 상태에서 잴 수 있습니다. 단, replay되는 등장 효과는 화면 밖에서 초기 상태로 돌아가니 그 섹션은 화면에 들어온 상태에서 잽니다([pitfalls.md](pitfalls.md)).
- 태블릿·폰은 `page.setViewportSize({ width: 810, height: 1080 })`, `390×844`로 바꿔서 같은 측정을 반복합니다. 창 크기를 바꿀 수 없으면 [`responsive-frame.js`](../scripts/responsive-frame.js)의 iframe을 씁니다.
- 스크롤 연출이 있는 구간은 [`scroll-sequence.js`](../scripts/scroll-sequence.js)로 scrollY 지점별 위치를 기록합니다.
- 주요 카드·버튼은 [`hover-probe.js`](../scripts/hover-probe.js)로 hover 전후 값을 기록합니다.

### 1-3. 이미지 목록
- [`image-inventory.js`](../scripts/image-inventory.js)로 섹션이 쓰는 이미지를 모두 뽑습니다. 숨은 화면의 이미지, CSS 배경, CSS 변수로 쓰는 이미지(유리 효과용 blur 사본 등)까지 나옵니다.

### 1-4. 참고 캡처
- 섹션별 캡처를 페이지당 1~3장의 묶음 이미지로 만들어 둡니다. AI 코딩 도구는 첨부 개수 제한이 있는 경우가 많습니다.

## 2. 분할
- 공통 레이아웃(헤더·메뉴·버튼·푸터·페이지 전환)과 첫 화면(히어로)을 첫 묶음으로 둡니다.
- 그 뒤는 섹션 4~6개 단위로 나눕니다.
- 묶음마다 `모션 값 일부 + geometry 일부 + 이미지 manifest 일부 + 캡처`를 한 세트로 만듭니다.

## 3. 이미지
- 원본 이미지는 쓰지 않습니다. 모두 생성합니다. 순서와 prompt 쓰는 법은 [prompts/img-gen.md](../prompts/img-gen.md)에 있습니다.
- `img-gen.js plan` → prompt 채우기 → `img-gen.js gen`. 생성한 이미지는 원본과 같은 크기·crop으로 맞춰지고, blur·모바일 사본은 자동으로 만들어집니다.
- 로고·아이콘은 생성하지 말고 SVG로 직접 그립니다.

## 4. 구현
- [prompts/build-batch.md](../prompts/build-batch.md)를 사용합니다.
- 브랜드를 바꿔서 재현한다면 이름 매핑(원본 이름 → 새 이름)을 매번 첨부합니다.

## 5. 비교
같은 조건을 맞추는 것이 가장 중요합니다.
- 같은 화면 크기(1440×900 등)
- 같은 scrollY
- hover 전 마우스 위치 초기화, 같은 대기 시간(스프링이 멈출 때까지 1~1.5초)
- **같은 모션 시작 시점.** intro나 등장 효과는 [`motion-trace.js`](../scripts/motion-trace.js)로 두 페이지를 매 프레임 기록하고, 각자의 움직임이 시작한 순간에 맞춰 비교합니다. 페이지를 연 시점 기준으로 비교하면 안 됩니다.
- **최신 빌드인지 확인.** 미리보기 링크가 예전 빌드에 고정되어 있는 경우가 있습니다([pitfalls.md](pitfalls.md) 참고).

무엇을 비교하나:
- 배치: [`compare.js`](../scripts/compare.js)로 두 geometry 덤프의 차이 표를 만듭니다. 섹션 하나가 빠져도 뒤가 밀리지 않고, 태그가 달라도(DIV ↔ IMG) 위치·크기로 짝을 찾습니다.
- 스크롤: 같은 `scroll-sequence` 호출 결과를 나란히 봅니다(`#번호`가 같은 요소입니다).
- hover: `hover-probe` 결과를 나란히 봅니다.
- 타이밍: `compareTraces` 결과 표.
- 빛 효과·canvas: [`frame-strip.js`](../scripts/frame-strip.js)로 같은 영역을 연속 캡처해 두 줄로 놓고 봅니다.
- 눈으로 볼 때는 **원래 해상도로** 봅니다. 축소한 캡처는 얇은 선이나 작은 아이콘을 지워서 없는 차이를 만들어냅니다.

## 6. 수정
- [prompts/fix-from-diff.md](../prompts/fix-from-diff.md)에 차이 표를 그대로 붙여 넣습니다.
- 한 요소가 크게 어긋나면, 그 요소보다 **위나 같은 줄에 빠진 구조**가 없는지 먼저 봅니다. 줄 하나가 빠지면 나머지가 통째로 밀립니다.
- AI가 "고쳤다"고 하면 반드시 다시 측정합니다.

## 7. 반복과 마무리
- 몇 px 수준이 되면 다음 묶음으로 넘어갑니다.
- 마지막에 모든 페이지 × 3개 화면 크기에서 콘솔 에러와 가로 스크롤 여부를 확인합니다.
