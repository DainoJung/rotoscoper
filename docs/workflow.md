# 작업 흐름 상세

## 1. 수집

### 1-1. 모션: 편집기 audit
- 원본 편집기에서 AI에게 **읽기 전용** audit을 요청합니다([prompts/editor-audit.md](../prompts/editor-audit.md)).
- 받을 것: 페이지별 표(등장 효과, 스크롤, sticky, hover/press, 전환 값), 컴포넌트별 모든 상태, 코드 효과의 동작 공식
- 홈처럼 복잡한 페이지는 단독으로, 나머지는 3~7페이지씩 묶어서 요청합니다.
- 태블릿·폰은 "데스크톱과 다른 점만" 따로 요청하면 문서가 짧아집니다.

### 1-2. 레이아웃: 라이브 측정
- 배포된 사이트를 브라우저로 열고 [`section-geometry.js`](../scripts/section-geometry.js)를 실행합니다.
- 먼저 `scrollThrough()`로 페이지 끝까지 한 번 내려야 합니다. 그래야 등장 애니메이션 요소가 다 그려진 상태에서 잴 수 있습니다.
- 태블릿·폰은 [`responsive-frame.js`](../scripts/responsive-frame.js)로 iframe 폭을 810/390으로 바꿔 측정합니다.
- 스크롤 연출이 있는 구간은 [`scroll-sequence.js`](../scripts/scroll-sequence.js)로 scrollY 지점별 위치를 기록합니다.
- 주요 카드·버튼은 [`hover-probe.js`](../scripts/hover-probe.js)로 hover 전후 값을 기록합니다.

### 1-3. 참고 캡처
- 섹션별 캡처를 페이지당 1~3장의 묶음 이미지로 만들어 둡니다. AI 코딩 도구는 첨부 개수 제한이 있는 경우가 많습니다.

## 2. 분할
- 공통 레이아웃(헤더·메뉴·버튼·푸터·페이지 전환)과 첫 화면(히어로)을 첫 묶음으로 둡니다.
- 그 뒤는 섹션 4~6개 단위로 나눕니다.
- 묶음마다 `audit 일부 + geometry 일부 + 캡처`를 한 세트로 만듭니다.

## 3. 구현
- [prompts/build-batch.md](../prompts/build-batch.md)를 사용합니다.
- 브랜드를 바꿔서 재현한다면 이름 매핑(원본 이름 → 새 이름)을 매번 첨부합니다.

## 4. 비교
같은 조건을 맞추는 것이 가장 중요합니다.
- 같은 화면 크기(1440×900 등)
- 같은 scrollY
- hover 전 마우스 위치 초기화, 같은 대기 시간(스프링이 멈출 때까지 1~1.5초)
- **최신 빌드인지 확인.** 미리보기 링크가 예전 빌드에 고정되어 있는 경우가 있습니다([pitfalls.md](pitfalls.md) 참고).

[`compare.js`](../scripts/compare.js)로 두 덤프의 차이 표를 만듭니다.

## 5. 수정
- [prompts/fix-from-diff.md](../prompts/fix-from-diff.md)에 차이 표를 그대로 붙여 넣습니다.
- AI가 "고쳤다"고 하면 반드시 다시 측정합니다.

## 6. 반복과 마무리
- 몇 px 수준이 되면 다음 묶음으로 넘어갑니다.
- 마지막에 모든 페이지 × 3개 화면 크기에서 콘솔 에러와 가로 스크롤 여부를 확인합니다.
