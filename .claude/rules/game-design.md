# Game Design Rules

## 게임 철학

- "생각"이 아니라 "반응" 기반 게임플레이
- 1판 목표 = 10~15초 (너무 길면 안 됨)
- 즉시 시작, 즉시 실패, 즉시 재시작 (메뉴 없음)
- 페이지 로드 후 클릭/스페이스 한 번으로 바로 시작
- 결과 화면이 핵심 전환 포인트 — 다음 게임으로 자연스럽게 유도

## 게임 목록 & URL

| 게임 | URL | 상태 |
|------|-----|------|
| GrammarSmash | `/play/smash` | Chrome Extension에서 이식 |
| GrammarPang | `/play/pang` | Phase 2 구현 |
| GrammarBobble | `/play/bobble` | Phase 3 구현 |

## GrammarPang 메카닉 (Super Pang + Grammar + 2-Hit Correction)

**한 줄 설명**: Super Pang처럼 문장 볼이 화면을 튀어다님. 쏘면 단어 볼로 분열. 오답 단어는 2번 쏴야 제거 — 1타에 정답으로 변환되어 문법을 배우고, 2타에 소멸.

> 구현 상세(물리 상수, 클래스 구조, stages.json, 충돌 규칙): `.claude/rules/pang-spec.md`

### 핵심 컨셉

- **문장 볼**: 문장 전체가 하나의 공처럼 화면을 튀어다님 (처음부터 문장 전체가 보임)
- **분열**: 총알이 문장 볼에 맞으면 → 단어 하나씩 볼로 쪼개져 사방으로 튐
- **2-Hit WRONG**: 오답 단어 볼은 2번 쏴야 제거. 1타 → 정답으로 변환(학습), 2타 → 소멸(클리어)
- **1-Hit CORRECT**: 정답 단어 볼은 쏘면 HP -1 페널티 (구별 능력이 핵심)

### 스테이지 구조

레벨이 높아질수록 시작 문장 볼 수 증가 (최대 5개) + 속도 증가

| 스테이지 | 시작 문장 볼 수 | 볼 속도 | 특징 |
|----------|----------------|---------|------|
| 1–2 | 1개 | 느림 | 튜토리얼 |
| 3–4 | 2개 | 보통 | 볼 2개 동시 관리 |
| 5–6 | 3개 | 빠름 | 단어 볼 혼잡 |
| 7–8 | 4개 | 더 빠름 | 시야 분산 필수 |
| 9–10 | 5개 | 최대 | 카오스 모드 |

- MVP: 10 스테이지
- 스테이지 데이터: `data/stages.json`

### 플레이어 조작

- `← →` : 좌우 이동 (지면에서만)
- `Space` / 클릭 : 위로 총알 발사
- **사다리/점프 없음** — 컨트롤 단순화, 모바일 적합

### 게임 루프

```
Stage Start
→ N개 문장 볼 화면 상단 영역에서 등장, 즉시 볼 물리로 튕기기 시작
→ 플레이어 총알이 문장 볼에 맞으면 → 단어 볼들로 분열 + 사방으로 튕김
→ WRONG 단어 볼(🔴) 1타 맞으면 → FIXING 상태 (정답 단어로 변환, 🟡 amber)
→ WRONG 단어 볼(🟡) 2타 맞으면 → 소멸 + 점수
→ CORRECT 단어 볼(⚪) 맞으면 → HP -1
→ 어떤 단어 볼이든 바닥 닿으면 → HP -1
→ HP = 0 → GAME_OVER → RESULT
→ 스테이지 내 모든 WRONG 토큰 소멸 → STAGE_CLEAR → 다음 스테이지
```

### WordToken 상태 머신

```
WRONG (🔴 red #b91c1c, 원문 오답 단어)
  │  총알 1타
  ▼
FIXING (🟡 amber #f59e0b, 정답 단어로 표시, glow 효과)
  │  총알 2타
  ▼
CLEARED (소멸 + 점수)

CORRECT (⚪ white #f1f5f9, 정답 단어)
  │  총알 맞으면
  ▼
HP -1 (단어 사라짐, 패널티)
```

### 충돌 규칙

| 상황 | SentenceBall | WRONG 단어(🔴) | FIXING 단어(🟡) | CORRECT 단어(⚪) |
|------|-------------|--------------|----------------|----------------|
| 총알 1타 | 단어 볼로 분열 | → FIXING 상태 +1점 | → 소멸 +2점 | HP -1 |
| 바닥 닿음 | HP -1 | HP -1 | HP -1 | HP -1 |

### HP 시스템

- 초기 HP = 3
- CORRECT 단어 볼 격추 / 어떤 볼이든 바닥 닿음 → HP -1
- HP = 0 → GAME_OVER
- HUD에 HP 하트 아이콘으로 표시

### 보너스 시스템

- **PERFECT 보너스**: 스테이지에서 HP 손실 없으면 → 점수 ×1.5
- **콤보**: WRONG 연속 격추(1타/2타 모두 카운트)마다 +1, 5콤보마다 `🔥 xN COMBO`

### WRONG/FIXING 단어 시각 식별

색맹 대비: 색상 + 텍스트 레이블 병행

- WRONG: 빨강 (`#b91c1c`) + `WRONG` 라벨 + shake 애니메이션
- FIXING: 앰버 (`#f59e0b`) + 정답 단어 텍스트로 교체 + `→ FIXED` 라벨 + glow pulse
- CORRECT: 흰색 (`#f1f5f9`) + `CORRECT` 라벨

### 데이터 구조

`grammar.json`의 `wrongIndex` 필드 → 분열 시 해당 인덱스 단어가 WRONG 토큰.

```js
const tokens = sentence.split(' ');
tokens.map((word, i) => ({
  word,
  isWrong: i === item.wrongIndex,
  correctWord: item.correct,   // FIXING 상태에서 표시할 정답 단어
}));
```

### 학습 포인트

```
"He go to school yesterday" → 볼 분열
  He(⚪)  go(🔴)  to(⚪)  school(⚪)  yesterday(⚪)

go(🔴) 1타 → goes(🟡)  ← "아, 이렇게 고쳐야 하는구나"
goes(🟡) 2타 → 소멸 ✅ ← "확인 + 클리어"
```
→ **문법 교정 과정을 손으로 직접 체험**

### 상태 머신 (Pang 전용)

```
INIT
 │ Space / Click
 ▼
STAGE_INTRO  ← 0.8초 "Stage N" 오버레이 (자동 전환)
 │
 ▼
RUNNING ──────────────────────┐
 │ HP = 0          모든 WRONG │ 소멸
 ▼                            ▼
GAME_OVER               STAGE_CLEAR ← 1.2초 점수 표시
 │                            │ stage < 10       stage = 10
 ▼                            │                      ▼
RESULT                        ▼                   RESULT
                      STAGE_INTRO(다음)
```

## GrammarBobble 메카닉

- Puzzle Bobble 스타일
- 문법적으로 맞는 단어끼리 연결(매칭)하면 제거
- 발사체: 단어 버블
- 연결 가능한 단어가 없으면 쌓임 → 한계선 도달 시 FAIL

## 상태 머신 규칙

모든 게임은 아래 상태만 가짐:

```
INIT → RUNNING → FAIL → RESULT → RESTART(→ RUNNING)
```

- `INIT`: 인트로 화면 표시 (규칙 테이블 + 조작법). Space/클릭으로 RUNNING 진입
- 재시작(Play Again)은 INIT을 거치지 않고 곧바로 RUNNING
- 상태 전환은 반드시 `setState(newState)` 함수를 통해서만
- 상태 바깥에서 직접 변수 변경 금지

## GrammarSmash 게임 규칙 (Shooter)

- 플레이어: 화면 하단 중앙, ← → 키 / 마우스로 좌우 이동
- 문장들이 화면 상단에서 낙하
- Space / 클릭 → 총알 발사 (위쪽)

| 상황 | 오답 문장 (빨강 WRONG) | 정답 문장 (초록 CORRECT) |
|------|----------------------|------------------------|
| 총알로 맞추면 | ✅ 점수 +2 | ❌ 즉시 FAIL |
| 플레이어가 부딪히면 | ❌ 즉시 FAIL | ✅ 점수 +3 (먹기) |
| 바닥 통과(놓치면) | ❌ 즉시 FAIL | ❌ 즉시 FAIL |

## 레벨 시스템 (Lv0–Lv10)

```js
const LEVEL_THRESHOLDS = [0, 5, 12, 21, 32, 45, 60, 77, 96, 117, 140];
```

- 점수가 임계값을 넘을 때마다 레벨 업 (`_checkLevelUp()`은 `_addScore()` 내에서 호출)
- 레벨 업 시: 청록색 `⬆ LvN` FloatingText + `levelUp()` 사운드
- HUD에 현재 레벨 상시 표시 (`#hud-level`, cyan `#22d3ee`)
- Result Screen에 "Level reached: LvN" 표시

## 난이도 곡선

- 레벨과 점수가 함께 낙하 속도를 결정 — 레벨 업 시 체감 점프
- 속도 상한선 필수 (무한 증가 금지)

```js
// 낙하 속도: 레벨 기여 + 점수 기여
fallSpeed = Math.min(BASE_FALL + level * 15 + score * 2, MAX_FALL)

// 스폰 쿨다운: 레벨이 올라갈수록 빠르게 좁아짐
spawnCooldown = Math.max(2.5 - level * 0.15 - score * 0.02, 0.8)
```

## 플래시 메카닉

스폰 직후 1.2초간 문장이 초록↔빨강으로 교차 점멸 (7Hz). 색상만으로 정답/오답을 판단할 수 없는 상태.

- 낙하 속도: 플래시 중 `fallSpeed * 0.5` (50% 감속 — 유저 판단 시간 확보)
- 라벨: `CORRECT`/`WRONG` 대신 `⚡ x2` 표시
- 플래시 중 올바른 행동 (오답 격추 / 정답 접촉) → **2배 점수** (`+4` / `+6`) + `⚡ x2` FloatingText
- 플래시 중 FAIL 케이스는 동일한 FAIL 규칙 적용 (추가 감점 없음)
- 1.2초 경과 후: 색상 고정(정답=초록, 오답=빨강), 라벨 표시, 정상 속도 및 점수로 복귀

## 콤보 시스템

- 연속 성공(오답 격추 or 정답 접촉)마다 `combo` +1
- 5콤보마다 fallSpeed 추가 부스트 + `🔥 xN COMBO` FloatingText 표시
- 게임 종료(FAIL) 시 콤보는 자동 종료 — 별도 리셋 불필요
- Result Screen에 **최대 콤보** 수치 표시

```js
combo++;
if (combo % 5 === 0) {
  fallSpeed = Math.min(fallSpeed + 20, MAX_FALL);
  // FloatingText: `🔥 x${combo} COMBO`
}
maxCombo = Math.max(maxCombo, combo);
```

## Best Score / New Record

- Best Score는 `localStorage.grammarSmashBest`에 저장
- 신기록 갱신 시 Result Screen에 `🔥 New Record!` 플래시 애니메이션
- "한 번 더" 유도가 목적

## 사운드 시스템

- **Web Audio API** 사용 — 오디오 파일 0개, 코드로 합성
- `AudioContext`는 첫 사용자 인터랙션 후 resume (브라우저 자동 정지 정책 대응)
- 오프라인 동작·CSP 정책 모두 충족

| 이벤트 | 메서드 | 특성 |
|--------|--------|------|
| 총 발사 | `shoot()` | 하강 square sweep |
| 오답 격추 +2 | `hitWrong()` | pop + 후속 tone |
| 정답 접촉 +3 | `eatCorrect()` | 상승 sine sweep |
| FAIL | `fail()` | 하강 sawtooth + 저음 |
| 5콤보 | `combo()` | 4음 arpeggio |
| 레벨 업 | `levelUp()` | 5음 ascending jingle |

## 배경

- `StarField` 클래스: 3레이어(멀리·중간·가까이) 별들이 아래로 흘러 상승 비행감 연출
- 가장 빠른 별에 motion streak (상향 궤적) 적용
- `draw()` / `update()` — 인트로 화면에도 동일하게 표시

## Canvas 크기

- `CANVAS_WIDTH = 600`, `CANVAS_HEIGHT = 400`, `GROUND_Y = 368`
- 반응형: Canvas 자체 크기는 고정, 래퍼에 CSS `zoom` 속성으로만 조절 (`transform: scale` 금지 — layout 반영 안 돼 클리핑 발생)

## Result Screen 규칙

- 게임 종료 후 0.3초 딜레이 후 표시
- TextBoi CTA 항상 표시 (조건부 숨김 금지)
- "Play Again"은 Space로도 동작
- 최고 점수는 `localStorage`에 저장
- **"다음 게임" 유도 버튼 필수** — 게임별 순서: Smash → Pang → Bobble → Smash
  ```
  🔥 Next Challenge:
  → GrammarPang
  [ Play Next ]
  ```

## FAIL 원인 설명 (필수)

FAIL 발생 시 Result Screen에 원인 문장과 영어 설명을 반드시 표시한다.

**표시 형식:**
```
❌ You shot a correct sentence!
  "She goes to the market every day"
  → 'Goes' is correct — third-person singular needs -s.

또는

💨 You missed a wrong sentence!
  "She go to the market every day"
  → 'Go' → 'goes': third-person singular needs -s.
```

**구현 규칙:**
- FAIL 유발 문장 객체를 `game.failSentence`에 저장해 Result Screen에 전달
- `failReason`: `'shot-correct'` | `'missed-wrong'`
- `explanation` 필드는 `grammar.json` / Supabase에서 로드 (하드코딩 금지)
- 설명 영역은 Result Screen의 고정 영역 — 항상 표시, 빈 경우 없음

## 접근성

- 마우스 클릭/터치로도 총알 발사 (모바일 지원 필수)
- 색맹 대비: 정답/오답 구분에 색상 외 텍스트 레이블 병행

## 데이터 구조

**로딩 순서** (`main.js`): Supabase → 로컬 `grammar.json` → 하드코딩 fallback

**Supabase 테이블** (`grammarsmash_sentences`, textBoi-us 프로젝트):

| 컬럼 | 타입 | 설명 |
|------|------|------|
| sentence | text | 문장 |
| is_correct | boolean | 정답 여부 |
| explanation | text | 영어 설명 (필수) |
| category | text | 카테고리 (선택) |

- JS 매핑: `is_correct` → `isCorrect`, `explanation` 그대로 사용
- 로딩 시 10개 미만이면 로컬 fallback으로 전환
- `explanation` 필드 필수 — Result Screen에 항상 표시됨

**비율 규칙**: 정답 : 오답 ≈ 1:2 (정답이 너무 많으면 게임 불가)
