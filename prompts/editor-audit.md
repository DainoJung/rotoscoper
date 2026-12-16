# 편집기 AI로 모션 설정값 뽑기 (읽기 전용 audit)

원본을 편집할 권한이 있는 경우에 씁니다. 예를 들면 본인 프로젝트이거나, 라이선스에 따라 Remix한 템플릿인 경우입니다.
Framer 기준으로 썼지만 Webflow, Figma(+플러그인) 등 편집기 안에 AI가 있는 도구라면 비슷하게 쓸 수 있습니다.
편집기에 들어갈 수 없으면 `node scripts/motion-extract.js <url>`로 배포된 페이지에서 값을 꺼냅니다([docs/workflow.md](../docs/workflow.md) 1-1).

**요령**
- 첫 줄에 "아무것도 바꾸지 마"를 꼭 넣으세요. 넣지 않으면 AI가 프로젝트를 고치기도 합니다.
- 결과는 "다운로드 가능한 markdown 파일"로 요청하세요. 채팅 답변은 길이 제한 때문에 잘립니다.
- 페이지가 많으면 3~7페이지씩 나눠서 요청하세요.

## 1. 페이지 audit (데스크톱)

```
Do not change anything. Read-only audit of the <PAGE> page. List EVERY layer or component
instance that has an interaction or animation setting: Appear/entrance effects, Scroll effects /
scroll transforms / scroll speed / sticky, Hover / Press / Focus variants or effects, Loop effects,
Drag, Ticker/marquee, variant transitions, smart component interactions, and code components /
code overrides. For each, give: section (in page order), layer path, effect type, trigger, exact
FROM and TO values (opacity, x, y, scale, rotate, blur, skew, size, color...), transition type and
exact values (spring stiffness/damping/mass or duration/bounce, or bezier + duration), delay,
stagger, replay, thresholds and scroll ranges. For code overrides/components, describe the runtime
behavior with exact formulas. Output compact tables per section. Provide it as a downloadable
markdown file.
```

## 2. 여러 페이지 한 번에 (공통 컴포넌트는 이름만)

```
Do not change anything. Read-only audit, same format as before, for these pages: <LIST>.
DESKTOP breakpoint only. Reference reusable components already documented (<LIST>) by name only;
fully document any NEW components. Provide it as a downloadable markdown file.
```

## 3. 태블릿·폰 차이만

```
Do not change anything. Read-only audit of the TABLET and PHONE breakpoints for: <LIST>, plus the
shared layout (navigation incl. mobile menu, footer). For each section list ONLY what differs from
desktop: entrance values, scroll effects, sticky, hover/tap variants, component variant used,
hidden/visible layers, stack direction, gaps, paddings, column counts, font sizes, fixed sizes.
Say "same as desktop" when identical. Provide it as one downloadable markdown file.
```

## 4. 코드 파일 원문 (본인 소유 프로젝트만)

```
Do not change anything. Export the complete, verbatim source of every code file in this project
(code overrides and code components), each preceded by its file name, plus where each is used.
Provide it as one downloadable markdown file.
```

> 4번은 **본인이 작성했거나 재사용 권한이 확실한 코드**에만 쓰세요. 마켓 템플릿의 코드는 대부분 재배포가 금지되어 있습니다.
