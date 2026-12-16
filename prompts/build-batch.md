# 묶음 단위 구현 요청 (Lovable / Claude Code 공통)

첨부: `<batch>-audit.md`(모션: 편집기 audit 또는 motion-extract 결과), `<batch>-geometry.md`(레이아웃), `img/manifest.json`(생성한 이미지), 해당 구간 캡처 1~3장

```
Attached <batch>-audit.md is the exact animation/interaction audit for <SECTIONS>, and
<batch>-geometry.md is the layout measured on the live original at 1440px
(TAG x,y relative to section top, WxH, rN radius, fs font size, section heights).
Match BOTH: same layout AND same motion.
img/manifest.json lists the generated images: put each "out" file where its
"original" was used, with the same object-fit/position ("fit", "position"),
and set entries with a "variable" through that CSS custom property.
Never link or download the original images.

Rules:
- Use the exact numbers. Framer "spring with duration + bounce" → {type:'spring', duration, bounce};
  stiffness/damping/mass springs as given; tweens as cubic-bezier arrays; delays/staggers as given.
- Text entrance with tokenization word/line → split into tokens and animate each with the given style.
- Runtime formulas (scroll progress mapping, easing, stagger fractions, smoothing) must be
  implemented as written (useScroll + useTransform/useSpring or a rAF loop).
- Restructure markup where needed to match the layer structure.
- Desktop first; keep tablet/phone working.
After implementing, measure your version and print "original vs yours" for each section height
and main block, and list what you could not reproduce.
```

**요령**
- 모션 값이 motion-extract 결과라면, 순서와 타이밍을 정하는 코드(class를 붙였다 떼는 `setTimeout` 등)를 읽어서 한 줄로 덧붙이세요. 추출 결과에는 값만 있고 순서는 없을 때가 많습니다.
- 원본에 "몇 열 그리드"인지, "어느 카드가 기본으로 열려 있는지" 같은 **구조 정보**를 한 줄씩 덧붙이면 오차가 크게 줄어듭니다.
- 브랜드를 바꿔서 재현할 때는 "문구 길이가 달라져 줄바꿈이 달라질 수 있음"을 미리 알려주세요.
