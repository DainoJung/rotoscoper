# 비교 결과로 수정 요청

`compare.js`, `scroll-sequence.js`, `hover-probe.js`, `motion-trace.js`로 얻은 차이를 그대로 붙여 넣습니다.
"더 비슷하게 해줘"보다 훨씬 정확하게 고쳐집니다.

```
I compared the live original and your preview at 1440×900 with the same scroll positions.
Motion matches; only these values differ. Fix to the ORIGINAL values and re-measure:

| Section | Item | Original | Yours |
|---|---|---|---|
| Hero | card 1 (scrollY 0) | x40 y680 320px | x40 y500 320px |
| Features | layout | 2×2 grid, cards 540×360 | 4 columns 270×460 |
| Pricing | title | 40px / lh 44 / ls -0.8 | 56px |

(위 숫자는 예시입니다.)

Hover values measured on the original:
- <component>: <property> <from> → <to>, transition <...>

Timing measured from the moment each page's motion starts (not from page load):
| ms after start | element | Original | Yours |
|---|---|---|---|
| 300 | app panel | y674 | y720 |

Keep all timing/easing as is unless the timing table says otherwise.
Print the same tables with your new values after fixing.
```

## 자주 쓰는 한 줄 요청
- "audit에 값이 없어서 임의로 정한 부분만 목록으로 정리해줘."
- "○○ 섹션을 원본과 같은 scrollY(0/450/900/...)에서 위치·크기를 찍어 비교해줘."
- "○○ hover 전후 computed style을 원본과 비교해서 다른 것만 고쳐."
