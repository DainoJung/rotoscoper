# 끝까지 자율 진행 (Claude Code + 브라우저 도구)

사전 준비: 브라우저 자동화 도구(예: Aside MCP `claude mcp add aside --scope user -- aside mcp`, 또는 Playwright MCP)와 ffmpeg, 이미지 생성 도구(기본 `image-use`)를 준비하고, `docs/spec/` 아래에 audit(또는 motion-extract 결과)·geometry·이미지 inventory·캡처를 둡니다.

```
이 저장소는 <원본 URL>의 레이아웃·애니메이션·hover를 재현하는 프로젝트야.
(재현 권한: <본인 사이트 / 라이선스 / 허락 근거>)

중간에 확인받지 말고 아래 단계를 끝까지 진행해. 막히면 합리적으로 판단하고 마지막에 보고해.

[자료] docs/spec/ — *-audit.md 또는 *-motion.md(모션), *-geometry.md(레이아웃), responsive/(태블릿·폰), img/inventory.json(이미지), reference/(캡처)

[이미지] 원본 이미지는 쓰지 마. scripts/img-gen.js plan으로 manifest를 만들고, prompts/img-gen.md대로 prompt를 채운 뒤 gen으로 생성해서 써.

[진행 순서]
<묶음 1> → <묶음 2> → ... → 태블릿·폰 → 최종 점검(모든 페이지 × 3개 화면 크기)

[매 단계마다]
- 로컬 dev 서버를 띄우고, 브라우저 도구로 원본과 로컬을 같은 화면 크기·같은 스크롤 위치에서 비교:
  섹션 높이, 요소 위치·크기·radius·글자 크기, hover 전후 값, 스크롤 단계별 위치,
  등장·intro 타이밍(각 페이지의 모션 시작 시점에 맞춰서)
  (scripts/의 section-geometry, compare, scroll-sequence, hover-probe, motion-trace, frame-strip 사용)
- 눈으로 판단할 때는 원래 해상도로 확인
- 차이가 몇 px 수준이 될 때까지 수정·재비교 반복
- 콘솔 에러 0개, 가로 스크롤 생기는 페이지 0개
- 단계가 끝나면 커밋하고 push
- docs/spec/PROGRESS.md에 완료 단계, 남은 차이, 다음 할 일을 계속 기록
  (맥락이 끊기면 이 파일을 읽고 이어서 진행)

[마지막 보고] 페이지별 원본 vs 로컬 비교표, 못 맞춘 부분과 이유, 임의로 정한 값 목록
```

중간에 끊겼을 때:
```
docs/spec/PROGRESS.md를 읽고 남은 단계를 확인 없이 끝까지 이어서 진행해.
```
