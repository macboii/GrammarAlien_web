# Development Plan

> **출발점**: GrammarSmash Chrome Extension → grammaralien.com 멀티게임 플랫폼
> **재사용 가능**: `game.js` 게임 엔진, `grammar.json` 데이터, Result Screen, 상태머신 패턴
> **제거**: idle 감지, toast, chrome.* API, manifest.json

---

## Phase 1 — GrammarSmash MVP 런칭 (3~5일) `예정`

> **목표**: grammaralien.com에서 GrammarSmash 플레이 가능. 여기까지면 출시 가능.
> **완료 기준**: 허브 → Smash 진입 → 게임 루프 → 결과 화면 전 구간 오류 없음 + Cloudflare 배포

### 1-1. 프로젝트 초기화 `예정`

```
작업:
- Vite 프로젝트 초기화 (vanilla 템플릿)
- 폴더 구조 생성: styles/, js/games/smash/, js/utils/, assets/, data/
- .gitignore: node_modules/, dist/, .env.local
- package.json scripts: dev / build / preview
- Cloudflare Pages 연동용 _redirects 파일 (dist에 복사되도록 설정)

최소 검증: npm run dev 실행 후 localhost 접속 확인
```

### 1-2. 메인 허브 페이지 `예정`

```
작업:
- index.html: GrammarSmash / GrammarPang / GrammarBobble 3개 카드 UI
- 카드 클릭 → 해당 게임으로 이동 (Phase 1에서는 Smash만 활성화, 나머지 "Coming Soon")
- styles/main.css: 다크 테마, 카드 레이아웃, 반응형 (모바일 기준 375px)
- favicon + 기본 OG 메타태그

최소 검증: 모바일/데스크탑에서 카드 3개 렌더링 확인, Smash 카드 클릭 시 게임 진입
```

### 1-3. SPA 라우터 `예정`

```
작업:
- js/router.js: 해시 라우터 구현
  - / → 허브 페이지
  - /play/smash → GrammarSmash
  - /play/pang → (Phase 2, 현재는 허브로 리다이렉트)
  - /play/bobble → (Phase 3, 현재는 허브로 리다이렉트)
- 뒤로가기(popstate) 처리

최소 검증: URL 직접 입력 / 뒤로가기 모두 정상 동작
```

### 1-4. GrammarSmash 이식 `예정`

```
작업:
- Chrome Extension game.js → js/games/smash/ 이식
  - 파일 분리: smash.js (게임 엔진), smash-data.js (문장 로더)
  - chrome.* API 전부 제거
  - chrome.storage.local → localStorage
  - Phaser.js Scene 구조로 리팩토링 (또는 순수 Canvas 유지 — 성능 확인 후 결정)

- js/utils/storage.js: localStorage 래퍼
  - getBest(gameKey), setBest(gameKey, score)
  - getNickname(), setNickname(name)

- js/utils/supabase.js: Supabase fetch 래퍼
  - submitScore(nickname, score, game), loadLeaderboard(game)
  - 실패 시 silent fail (throw 금지)

- data/grammar.json: Chrome Extension에서 복사 + isCorrect/explanation 필드 확인

이식 체크리스트:
- [ ] chrome.storage 참조 없음
- [ ] chrome.runtime 참조 없음
- [ ] eval() / new Function() 없음
- [ ] 인라인 이벤트 핸들러 없음
- [ ] 외부 CDN fetch 없음 (Supabase 제외)

최소 검증: 브라우저에서 INIT → RUNNING → FAIL → RESULT 전체 루프 동작
```

### 1-5. Result Screen + 다음 게임 유도 `예정`

```
작업:
- Result Screen 이식 (FAIL 원인 / Score / Best / Combo / 리더보드)
- "다음 게임" 유도 버튼 추가:
    🔥 Next Challenge:
    → GrammarPang (Coming Soon)
    [ Play Next ]  ← 클릭 시 허브로 이동 (Phase 2 이전까지)
- TextBoi CTA 유지
- Play Again (Space 키 포함)
- 닉네임 최초 1회 입력 → localStorage 저장

최소 검증:
- FAIL 후 0.3초 내 Result Screen 표시
- 닉네임 입력 후 리더보드 표시 (Supabase 연결 전이면 mock)
- "Play Next" 클릭 시 허브로 이동
```

### 1-6. Cloudflare Pages 배포 `예정`

```
작업:
- npm run build 확인 (dist/ 생성)
- dist/_redirects 파일 확인 (/*  /index.html  200)
- Cloudflare Pages 프로젝트 생성 + GitHub 연동
- grammaralien.com 도메인 연결 (Cloudflare DNS)
- VITE_SUPABASE_* 환경변수는 설정하지 않음 (Worker Secret으로 대체)

최소 검증:
- https://grammaralien.com 접속 + HTTPS 확인
- 게임 전체 루프 프로덕션 동작 확인
- 모바일 Chrome/Safari 플레이 확인
```

### 1-7. Cloudflare Worker 프록시 구축 `예정`

> **목적**: Supabase anon key가 브라우저 DevTools에서 완전히 비노출되도록
> **상세 명세**: `.claude/rules/web-policy.md` §Cloudflare Worker 프록시 참조

```
작업:
- workers/supabase-proxy.js 작성
  - GET  /api/sentences          → grammarsmash_sentences
  - GET  /api/leaderboard?game=  → grammarsmash_leaderboard
  - POST /api/submit-score        → grammarsmash_leaderboard upsert
  - CORS 헤더 설정
- wrangler.toml 설정 (routes, name)
- Worker Secret 등록:
    wrangler secret put SUPABASE_URL
    wrangler secret put SUPABASE_KEY
- js/games/smash/data.js: fetch('/api/sentences') 로 교체
- js/utils/supabase.js: fetch('/api/leaderboard'), fetch('/api/submit-score') 로 교체
- import.meta.env.VITE_SUPABASE_* 참조 전부 제거
- Cloudflare Pages 환경변수에서 VITE_SUPABASE_* 삭제

최소 검증:
- 프로덕션에서 /api/sentences 응답 확인
- 브라우저 DevTools Network 탭에서 Supabase URL/키 미노출 확인
- 로컬 wrangler dev 환경에서 게임 정상 동작 확인
```

---

## Phase 2 — GrammarPang 구현 (7~10일) `예정`

> **완료 기준**: `/play/pang`에서 Super Pang 스타일 볼 물리 + 2-Hit 교정 메카닉 정상 동작
> **컨셉**: 문장 볼이 화면을 튕기며 다님 → 쏘면 단어 볼로 분열 → WRONG 단어 2타 교정
> **상세 명세**: `.claude/rules/pang-spec.md` — 클래스 구조, 물리 상수, stages.json, 렌더링 순서
> **구현 순서**: pang-spec.md §15 "구현 순서" 따를 것

### 2-1. 스테이지 데이터 생성 `예정`

```
작업:
- data/stages.json 신규 생성 (10스테이지)
  {
    stage: 1,
    sentenceCount: 1,      // 시작 시 동시 튕기는 문장 볼 수 (최대 5)
    totalSentences: 3,     // 스테이지 클리어까지 처리할 총 문장 수
    ballSpeed: 55,         // 볼 기준 속도 (px/s)
  }
- 난이도 곡선: sentenceCount 1→1→2→2→3→3→4→4→5→5
- ballSpeed: 55 → 65 → 70 → 80 → 90 → 100 → 110 → 120 → 135 → 150

최소 검증: stages.json 로드 + 스테이지 1 문장 볼 1개 화면에 표시
```

### 2-2. SentenceBall 물리 `예정`

```
작업:
- SentenceBall 클래스: 문장 전체를 하나의 볼로 표현
  - 화면 상단 영역(y=40~120)에서 스폰, 즉시 볼 물리 시작
  - 중력 적용, 4벽(바닥/천장/좌/우) 반사 + 감쇠
  - 바닥 닿으면 HP -1
- 렌더링: 파란 배경 + cyan 테두리 + 문장 텍스트 (처음부터 전체 보임)

최소 검증:
- 1개 볼이 화면을 튕기며 이동 + 바닥 터치 시 HP 감소
- 여러 볼(sentenceCount=3)이 동시에 튕기며 서로 독립적으로 동작
```

### 2-3. 총알 히트 → WordToken 분열 `예정`

```
작업:
- 총알이 SentenceBall 히트 → 단어 개수만큼 WordToken 생성 + 사방 튕김
- WordToken 물리: 중력 + 벽 반사 + 바닥 HP -1
- WordToken 상태: WRONG(🔴) / FIXING(🟡) / CORRECT(⚪)
- 렌더링: 상태별 색상 + 라벨 표시

최소 검증:
- 문장 볼 히트 시 단어 볼들이 분열되어 튕기는 것 확인
- WRONG/CORRECT 단어가 올바른 색상으로 구분됨
```

### 2-4. 2-Hit WRONG 교정 메카닉 `예정`

```
작업:
- WRONG 토큰(🔴) 1타: → FIXING 상태 (정답 단어로 텍스트 교체, amber glow)
  + FloatingText "→ {correctWord}", +1점, Slow Motion 0.25초
- FIXING 토큰(🟡) 2타: → 소멸 + +2점 + 콤보
- CORRECT 토큰(⚪) 격추: HP -1, stagePerfect = false
- STAGE_CLEAR 조건: 스테이지 내 모든 WRONG 토큰 소멸

최소 검증:
- WRONG → FIXING → CLEARED 전환 + 색상/텍스트 변화 확인
- CORRECT 격추 시 HP 감소 확인
- 모든 WRONG 소멸 후 STAGE_CLEAR 전환
```

### 2-5. 라우터 + 허브 UI + Result Screen `예정`

```
작업:
- /play/pang 라우트: 새 engine.js 연결
- 허브 카드: GrammarPang "Coming Soon" 제거
- HUD: HP 하트 + Stage N + Sentences N/M
- Result Screen: Score / Best / Stage reached / Max combo / Perfect stages
- "다음 게임" 버튼: GrammarBobble로 연결

최소 검증: 허브 → Pang → 10스테이지 루프 완주 또는 GAME_OVER → RESULT 정상 표시
```

### 2-6. 모바일 + UX 마무리 `예정`

```
작업:
- 터치: 좌/우 영역 탭 → 이동, 화면 탭 → 발사
- Canvas zoom 반응형 (375px ~ 1440px)

최소 검증: iOS Safari, Android Chrome 터치 플레이 가능
```

---

## Phase 3 — GrammarBobble + 폴리시 (7~10일) `예정`

> **완료 기준**: 3개 게임 모두 플레이 가능, UX 완성도

### 3-1. GrammarBobble 구현 `예정`

```
작업:
- js/games/bobble/bobble.js: 게임 엔진
  - Puzzle Bobble 스타일 버블 발사
  - 문법적으로 연결 가능한 단어 버블끼리 매칭 → 연결 그룹 제거
  - 연결 불가 버블 → 쌓임
  - 한계선 도달 → FAIL
- 물리: 발사 각도 계산, 벽 반사, 버블 그리드 정착

최소 검증: 버블 발사 + 매칭 제거 + 한계선 FAIL 동작
```

### 3-2. 사운드 시스템 `예정`

```
작업:
- js/utils/sound.js: Web Audio API 공통 유틸
  - shoot(), hit(), fail(), combo(), levelUp() — 코드 합성 (오디오 파일 0개)
  - AudioContext lazy resume (첫 인터랙션 후)
- 3개 게임 모두 sound.js 연동

최소 검증: 각 이벤트 사운드 6종 동작
```

### 3-3. 허브 완성 + OG 메타태그 `예정`

```
작업:
- 허브 카드 3개 모두 활성화
- 결과 화면 "다음 게임" 순환: Smash → Pang → Bobble → Smash
- og.png 생성 (1200x630)
- OG 메타태그 + Twitter Card 추가
- Sitemap + robots.txt

최소 검증: SNS 공유 시 미리보기 정상 표시
```

---

## Phase 4 — 수익화 + 옵션 기능 `예정`

### 4-1. Supabase 글로벌 랭킹 `예정`

```
작업:
- grammarsmash_leaderboard 테이블 확인 (Chrome Extension에서 이미 생성)
- grammarPang, grammarBobble 테이블 추가 (필요 시)
- 닉네임 1회 입력 → 3개 게임 공유
- Top 50 + "You are #N" 표시

최소 검증: 제출 후 리더보드 렌더링 + silent fail 확인
```

### 4-2. AdSense `예정`

```
작업:
- 허브 페이지 광고 영역 추가 (게임 화면 제외)
- AdSense 코드 삽입 (Vite 빌드에서 제외 안 되도록 설정)

최소 검증: 광고 표시 확인, 게임 화면 미노출 확인
```

### 4-3. PostHog 분석 `예정`

```
작업:
- js/utils/analytics.js: PostHog 래퍼
  - track('game_start', { game }), track('game_fail', { score, game })
  - track('cta_click', { type: 'next_game' | 'textboi' | 'play_again' })
- 실패 시 silent fail (분석 오류가 게임 흐름 중단 금지)

최소 검증: PostHog 대시보드에서 이벤트 수신 확인
```

### 4-4. Daily Challenge `예정`

```
작업:
- 날짜 기준 고정 문장 세트 출제 (Supabase에서 category + date 필터)
- 허브에 Daily Challenge 배너 추가

최소 검증: 같은 날 접속 시 동일 문장 세트 출제
```

---

> **작업 규칙**: 각 작업의 최소 검증 통과 후 다음 진행.
> Phase 1 완료 = 출시 가능 상태. 이후 Phase는 배포 중 병렬 개발.
> 완료 시 상태 칸을 `완료`로 업데이트한다.
