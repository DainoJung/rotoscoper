# 이미지 생성 (img-gen)

**원본의 이미지는 쓰지 않습니다. 모든 이미지를 생성한 이미지로 바꿉니다.** 사진, 썸네일, 배경, 유리 효과용 blur 이미지까지 전부 해당합니다.
원본 이미지를 생성 모델에 참고 이미지(`--ref` 등)로 넣지도 않습니다. 그렇게 만든 결과는 원본의 변형물입니다.

## 순서

1. **목록 뽑기**: 원본 페이지에서 [`image-inventory.js`](../scripts/image-inventory.js)를 실행해 `inventory.json`으로 저장합니다.
   ```js
   const inv = await page.evaluate(imageInventory, { sectionSelector: '#hero' });
   ```
   숨어 있는 이미지(다른 탭·화면에 있는 것)도 `visible: false`로 함께 나옵니다.
2. **계획**: `node scripts/img-gen.js plan inventory.json --out spec/img/manifest.json --dir public/img`
   - 이미지마다 크기, crop 위치, 역할이 정해진 항목이 생깁니다.
   - blur 처리된 사본(`*-blur`)과 모바일용 사본(`*-m`)은 `derive` 항목이 됩니다. 이 항목은 생성하지 않고, 생성한 원 이미지에서 ffmpeg로 만듭니다. blur 강도(`derive.blur`)는 원본과 나란히 보며 조정합니다.
3. **prompt 채우기**: manifest의 각 `prompt`에 아래 방법대로 씁니다.
4. **생성**: `node scripts/img-gen.js gen spec/img/manifest.json`
   - 기본 생성기는 [`image-use`](https://github.com/leeguooooo/image-use)입니다. 다른 도구는 `IMG_GEN_CMD`로 바꿉니다(`{prompt} {raw} {gensize} {width} {height} {id}`가 각각 인자 하나로 들어갑니다).
     ```bash
     IMG_GEN_CMD="python3.12 /path/to/image-use {prompt} -o {raw} --size {gensize} --quiet --backend codex" \
       node scripts/img-gen.js gen spec/img/manifest.json --only hero-bg
     ```
   - 생성된 이미지는 목표 크기에 맞춰 원본과 같은 위치 기준으로 crop됩니다. 그다음 `derive` 항목이 만들어집니다.
   - 생성 모델의 출력은 대개 1536px 안팎입니다. 그보다 큰 배경은 확대되어 조금 부드러워지는데, 뒤에 깔리는 배경이나 blur 이미지라면 문제없습니다.
5. **연결**: 재현본에서 원본 이미지가 있던 자리에 `out` 경로를 넣습니다. `fit`과 `position`도 같게 둡니다. `variable`이 있는 항목은 같은 이름의 CSS 변수로 연결합니다.
6. **확인**: 같은 화면 크기에서 캡처를 나란히 봅니다. 사진 내용은 원래 다르므로, 위치, 크기, crop, 밝기, UI 뒤가 차분한지를 봅니다.

## prompt 쓰는 법

원본 사진을 묘사하지 말고, 그 이미지가 페이지에서 맡은 **역할**을 씁니다.

- **역할과 비율**: "full-bleed hero background, landscape 16:9, cropped around 50% / 40%"
- **UI가 올라가는 자리**: geometry 측정값에서 가져옵니다. 예: "the upper 55% sits behind a centered headline and a glass app window: keep it smooth and low-detail there"
- **밝기와 색의 범위**: 캡처에서 본 사실만 씁니다. 예: "deep blue at the top fading to pale blue, a warm band at about 55% height, darker at the bottom"
- **쓰지 않는 것**: 원본 사이트나 작가 이름, "same as …", 로고, 실존 인물, 브랜드, 이미지 안의 글자
- **썸네일 묶음**: 같은 prompt를 여러 번 돌리지 말고, 장면을 바꿔 각각 씁니다. 예: 세로형 영상 썸네일 6장 → 서로 다른 장면 6개
- **로고와 아이콘**: 생성하지 말고 SVG로 직접 그립니다.

틀:

```
<role>, <orientation>. <your own subject and setting>. <light and colour range>. <where UI sits and what stays quiet>. <photographic | illustrated>, no text, no logos.
```

예:

```
Full-bleed hero background photo, wide landscape. A misty mountain valley at dawn, layers of ridges fading into haze. Clear pale sky in the upper half, soft warm light along the ridgeline at about 60% of the height, cool green-grey slopes in the lower third. The upper half sits behind a centered headline and a large product screenshot: keep it smooth, no birds, no bright spots. Photographic, no text, no logos.
```
