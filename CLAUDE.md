# GrammarAlien — Web Game Platform

## 프로젝트 개요

**grammaralien.com**에서 서비스되는 웹 기반 영어 학습 게임 플랫폼.
Chrome Extension에서 웹으로 유입시키는 허브 구조로, 3개 게임을 순차 출시한다.

**퍼널**: Chrome Extension → grammaralien.com 허브 → 게임 플레이 → 결과 화면 → 다음 게임 유도

**게임 목록**:
- **GrammarSmash** (`/play/smash`) — 낙하 문장 슈터, Chrome Extension에서 이식
- **GrammarPang** (`/play/pang`) — 문장 맞추면 단어로 분해 후 단어까지 제거
- **GrammarBobble** (`/play/bobble`) — Puzzle Bobble 스타일, 문법 맞는 단어끼리 연결

---

## 기술 스택

- **Game Engine**: Phaser.js + Vanilla JS
- **Hosting**: Cloudflare Pages (`grammaralien.com`)
- **DNS**: Cloudflare
- **DB (선택적)**: Supabase — 랭킹 (textBoi-us 프로젝트 `azgplnfczforimmtpznx`)
- **Analytics (선택적)**: PostHog
- **빌드**: Vite

Next.js 사용 안 함 — SSR 불필요, Canvas 기반 게임에 장점 없음.

---

## 폴더 구조

```
grammaralien/
├── index.html              # 메인 허브 (게임 선택 카드)
├── styles/
│   └── main.css
├── js/
│   ├── main.js             # 초기화 + SPA 라우터
│   ├── router.js           # 해시 라우터 (/play/smash 등)
│   ├── ui/                 # 허브 UI 컴포넌트
│   ├── games/
│   │   ├── smash/          # GrammarSmash 엔진
│   │   ├── pang/           # GrammarPang 엔진
│   │   └── bobble/         # GrammarBobble 엔진
│   └── utils/              # 공통 유틸 (Supabase fetch, localStorage 등)
├── assets/
│   ├── images/
│   ├── sounds/
│   └── fonts/
└── data/
    └── grammar.json        # 로컬 fallback
```

---

## 게임 공통 루프

```
INIT → RUNNING → FAIL → RESULT → (다음 게임 유도 or RESTART)
```

Result Screen 핵심: `Score + 🔥 Next Challenge: → [GameName] [Play Next]`
→ Extension → Web 전환의 핵심 유도 포인트

---

## 규칙 & 계획 문서

| 파일 | 담당 내용 |
|------|----------|
| `.claude/rules/development-plan.md` | Phase별 작업 목록 + 완료 기준 |
| `.claude/rules/game-design.md` | 게임 철학, 상태머신, 3개 게임 메카닉, 데이터 구조 |
| `.claude/rules/web-policy.md` | Cloudflare Pages 배포, CSP, 환경변수, 성능 |
| `.claude/rules/coding-style.md` | JS 컨벤션, Phaser 규칙, 에러 처리 |
| `.claude/rules/commands.md` | 커맨드 파일 작성 규칙 |
| `.claude/skills/game-state-machine.md` | 상태머신 구현 템플릿 |
| `.claude/skills/result-screen.md` | Result Screen + 닉네임 입력 + 리더보드 구현 |
| `.claude/skills/obstacle-system.md` | GrammarSmash 낙하 문장 + 충돌 시스템 |
