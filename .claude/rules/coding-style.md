# Coding Style Rules

## 일반

- 파일당 단일 책임 (게임 하나 = 파일 하나)
- 전역 변수 금지 — 모든 상태는 게임 객체 내부에 보관
- `var` 금지, `const` 우선 / `let` 필요 시만
- 함수는 20줄 이하로 유지, 초과 시 분리

## 네이밍

- 클래스: `PascalCase` (e.g., `GrammarSmash`)
- 함수/변수: `camelCase`
- 상수: `UPPER_SNAKE_CASE` (e.g., `BASE_FALL`)
- 게임 상태 enum: `GAME_STATE.RUNNING` 패턴

## 주석

- WHY만 작성, WHAT은 생략
- 게임 수식/물리 공식에만 인라인 주석 허용

## Game Engine

- **Phaser.js 사용** — 게임 최적, 가벼움
- Phaser는 로컬 번들로 포함 (CDN 로드 금지)
- Phaser Scene 패턴 사용: `Preload → Create → Update` 사이클
- 순수 Canvas API로 구현 시: `requestAnimationFrame` 루프만 사용 (`setInterval` 금지)
- Canvas 크기: `CANVAS_WIDTH = 600`, `CANVAS_HEIGHT = 400` 상수로 고정
- 반응형: 래퍼에 CSS `zoom` 속성으로만 조절 (`transform: scale` 금지 — layout 반영 안 돼 클리핑 발생)
- 게임별 독립 모듈 — `js/games/smash/`, `js/games/pang/`, `js/games/bobble/`

## 웹 환경 규칙

- `chrome.*` API 사용 금지
- `eval()` / `new Function()` 사용 금지
- 인라인 이벤트 핸들러 금지 (`onclick=""` 등)
- 외부 CDN 스크립트 로드 금지 (Supabase fetch 제외)
- 환경변수는 `import.meta.env.VITE_*`로 접근

## 에러 처리

- 게임 로직 내부 에러는 조용히 처리 (콘솔 warn 허용)
- JSON 로드 실패 시 내장 fallback 데이터 사용
- Supabase 통신 실패 시 silent fail — 게임 흐름 중단 금지
- 절대 `alert()` 사용 금지
