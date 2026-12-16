# 묶음 단위 구현 요청 (Lovable / Claude Code 공통)

첨부: `<batch>-audit.md`(모션), `<batch>-geometry.md`(레이아웃), 해당 구간 캡처 1~3장

```
Attached <batch>-audit.md is the exact animation/interaction audit for <SECTIONS>, and
<batch>-geometry.md is the layout measured on the live original at 1440px
(TAG x,y relative to section top, WxH, rN radius, fs font size, section heights).
Match BOTH: same layout AND same motion.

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
- 원본에 "몇 열 그리드"인지, "어느 카드가 기본으로 열려 있는지" 같은 **구조 정보**를 한 줄씩 덧붙이면 오차가 크게 줄어듭니다.
- 브랜드를 바꿔서 재현할 때는 "문구 길이가 달라져 줄바꿈이 달라질 수 있음"을 미리 알려주세요.
